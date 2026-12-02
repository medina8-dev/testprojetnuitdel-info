"""Vues REST de l'application robots (QrX16, CH2019, télémétrie)."""
from django.utils import timezone
from rest_framework import status as http_status
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.permissions import IsControlCenterOrReadOnly
from missions.models import Mission

from alerts.models import Alert
from .models import DEFAULT_FLEET, ROBOT_CATALOGUE, Robot, RobotTelemetryLog
from .serializers import RobotSerializer, RobotTelemetryLogSerializer


def _log_telemetry(robot, payload):
    RobotTelemetryLog.objects.create(
        robot=robot,
        battery_pct=robot.battery_pct,
        signal_strength_pct=robot.signal_strength_pct,
        latitude=robot.latitude,
        longitude=robot.longitude,
        status=robot.status,
        temperature_c=robot.temperature_c,
        sensor_payload=payload,
        is_simulated=robot.is_simulated,
    )


class RobotViewSet(viewsets.ModelViewSet):
    """Flotte robots : lecture pour tous, ajout/modification/retrait par le centre de contrôle.

    La télémétrie (``/telemetry/``) reste ouverte à tout utilisateur connecté.
    """

    queryset = Robot.objects.select_related("mission").all()
    serializer_class = RobotSerializer
    permission_classes = [IsControlCenterOrReadOnly]
    pagination_class = None

    def get_permissions(self):
        if self.action == "telemetry":
            return [IsAuthenticated()]
        return super().get_permissions()

    def perform_create(self, serializer):
        robot = serializer.save()
        _log_telemetry(robot, {"event": "deployed"})

    @action(detail=False, methods=["get"])
    def catalogue(self, request):
        """Modèles de robots disponibles pour un déploiement rapide."""
        return Response([{"code": code, **spec} for code, spec in ROBOT_CATALOGUE.items()])

    @action(detail=False, methods=["post"], url_path="deploy-fleet")
    def deploy_fleet(self, request):
        """Déploie les robots du catalogue absents de la mission (par défaut QrX16 et CH2019)."""
        mission = Mission.objects.filter(pk=request.data.get("mission")).first()
        if mission is None:
            return Response(
                {"detail": "Mission introuvable pour le déploiement."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )
        codes = request.data.get("codes") or list(DEFAULT_FLEET)
        unknown = [c for c in codes if c not in ROBOT_CATALOGUE]
        if unknown:
            return Response(
                {"detail": f"Modèle(s) inconnu(s) : {', '.join(map(str, unknown))}."},
                status=http_status.HTTP_400_BAD_REQUEST,
            )
        created = []
        for idx, code in enumerate(codes):
            if Robot.objects.filter(mission=mission, code=code).exists():
                continue
            robot = Robot.objects.create(
                mission=mission,
                code=code,
                latitude=mission.base_latitude + 0.001 * (idx + 1),
                longitude=mission.base_longitude + 0.001 * (idx + 1),
                **ROBOT_CATALOGUE[code],
            )
            _log_telemetry(robot, {"event": "deployed"})
            created.append(robot)
        return Response(
            RobotSerializer(created, many=True).data,
            status=http_status.HTTP_201_CREATED if created else http_status.HTTP_200_OK,
        )

    def get_queryset(self):
        qs = super().get_queryset()
        mission_id = self.request.query_params.get("mission")
        if mission_id:
            qs = qs.filter(mission_id=mission_id)
        return qs

    @action(detail=True, methods=["post"])
    def telemetry(self, request, pk=None):
        """Enregistre une trame de télémétrie robot et met à jour son état."""
        robot = self.get_object()
        allowed = (
            "battery_pct",
            "signal_strength_pct",
            "latitude",
            "longitude",
            "status",
            "temperature_c",
            "sensor_alerts",
            "is_simulated",
        )
        payload = {k: request.data[k] for k in allowed if k in request.data}
        # Validation/typage via le sérialiseur (évite les erreurs 500 sur des valeurs texte)
        serializer = RobotSerializer(robot, data=payload, partial=True)
        serializer.is_valid(raise_exception=True)
        for field, value in serializer.validated_data.items():
            setattr(robot, field, value)
        robot.last_communication_at = timezone.now()
        if robot.battery_pct <= 15 and robot.status == Robot.Status.ONLINE:
            robot.status = Robot.Status.WARNING
        robot.save()

        _log_telemetry(robot, {"alerts": robot.sensor_alerts})

        if robot.battery_pct <= 15 or robot.status == Robot.Status.OFFLINE or robot.sensor_alerts:
            reasons = []
            if robot.battery_pct <= 15:
                reasons.append(f"batterie critique ({robot.battery_pct}%)")
            if robot.status == Robot.Status.OFFLINE:
                reasons.append("perte de communication")
            if robot.sensor_alerts:
                reasons.append("alerte(s) capteur : " + ", ".join(map(str, robot.sensor_alerts)))
            Alert.objects.create(
                mission=robot.mission,
                created_by=request.user,
                title=f"Robot {robot.code} : alerte télémétrie",
                message=" ; ".join(reasons),
                severity=Alert.Severity.CRITICAL
                if robot.status == Robot.Status.OFFLINE or robot.battery_pct <= 10
                else Alert.Severity.URGENT,
                category=Alert.Category.ROBOT,
                latitude=robot.latitude,
                longitude=robot.longitude,
                response_procedure=(
                    f"1. Vérifier le lien radio avec {robot.code}.\n"
                    "2. Mettre l'unité en veille basse consommation ou rappeler au camp de base."
                ),
                is_simulated=robot.is_simulated,
            )

        return Response(RobotSerializer(robot).data)


class RobotTelemetryLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = RobotTelemetryLog.objects.select_related("robot").all()
    serializer_class = RobotTelemetryLogSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = super().get_queryset()
        robot_id = self.request.query_params.get("robot")
        mission_id = self.request.query_params.get("mission")
        if robot_id:
            qs = qs.filter(robot_id=robot_id)
        if mission_id:
            qs = qs.filter(robot__mission_id=mission_id)
        return qs
