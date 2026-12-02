"""Vues REST de l'application alerts : alertes, SOS géolocalisé et incidents."""
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from missions.models import Mission
from navigation.models import PositionLog
from .crisis import CRISIS_SCENARIOS, reset_simulated_crises, trigger_crisis_scenario
from .models import Alert, Incident
from .serializers import AlertSerializer, IncidentSerializer


class AlertViewSet(viewsets.ModelViewSet):
    queryset = Alert.objects.select_related("mission", "created_by", "acknowledged_by").all()
    serializer_class = AlertSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        qs = super().get_queryset()
        mission_id = self.request.query_params.get("mission")
        severity = self.request.query_params.get("severity")
        status_param = self.request.query_params.get("status")
        if mission_id:
            qs = qs.filter(mission_id=mission_id)
        if severity:
            qs = qs.filter(severity=severity)
        if status_param:
            qs = qs.filter(status=status_param)
        return qs

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=True, methods=["post"])
    def acknowledge(self, request, pk=None):
        alert = self.get_object()
        alert.acknowledge(request.user)
        return Response(AlertSerializer(alert).data)

    @action(detail=True, methods=["post"])
    def resolve(self, request, pk=None):
        alert = self.get_object()
        alert.resolve()
        return Response(AlertSerializer(alert).data)

    @action(detail=False, methods=["post"])
    def sos(self, request):
        """Déclenche un SOS immédiat avec géolocalisation et création d'incident."""
        mission_id = request.data.get("mission")
        mission = (
            Mission.objects.filter(pk=mission_id).first()
            if mission_id
            else Mission.objects.order_by("-started_at").first()
        )
        if mission is None:
            return Response(
                {"detail": "Aucune mission active trouvée pour enregistrer le SOS."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        latest_pos = PositionLog.objects.filter(mission=mission).first()
        lat = request.data.get("latitude")
        lon = request.data.get("longitude")
        try:
            latitude = float(lat) if lat is not None else (latest_pos.latitude if latest_pos else mission.base_latitude)
            longitude = float(lon) if lon is not None else (latest_pos.longitude if latest_pos else mission.base_longitude)
        except (TypeError, ValueError):
            return Response(
                {"detail": "Coordonnées GPS invalides pour le signal SOS."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        note = str(request.data.get("message", "")).strip() or (
            "Signal de détresse déclenché manuellement depuis le poste explorateur."
        )
        is_simulated = bool(request.data.get("is_simulated", False))

        alert = Alert.objects.create(
            mission=mission,
            created_by=request.user,
            title=f"SOS URGENCE — {request.user.callsign or request.user.username}",
            message=note,
            severity=Alert.Severity.CRITICAL,
            category=Alert.Category.SOS,
            latitude=latitude,
            longitude=longitude,
            response_procedure=(
                "1. Maintenir la position sauf danger immédiat.\n"
                "2. Activer la balise de secours et rationner eau/énergie.\n"
                "3. Centre de contrôle : dépêcher l'équipe/robot QrX16 vers les coordonnées SOS."
            ),
            is_sos=True,
            is_simulated=is_simulated,
        )

        incident = Incident.objects.create(
            mission=mission,
            alert=alert,
            reporter=request.user,
            title=f"Incident SOS — {request.user.callsign or request.user.username}",
            description=note,
            severity=Alert.Severity.CRITICAL,
            location_label=f"GPS {latitude:.4f}, {longitude:.4f}",
            latitude=latitude,
            longitude=longitude,
            action_taken="Alerte SOS transmise au centre de contrôle.",
            is_simulated=is_simulated,
        )

        mission.status = Mission.Status.CRITICAL
        mission.save(update_fields=["status", "updated_at"])

        return Response(
            {
                "alert": AlertSerializer(alert).data,
                "incident": IncidentSerializer(incident).data,
            },
            status=status.HTTP_201_CREATED,
        )

    @action(detail=False, methods=["get"], url_path="crisis-scenarios")
    def crisis_scenarios(self, request):
        """Retourne la liste des scénarios de simulation de crise disponibles."""
        return Response(list(CRISIS_SCENARIOS.values()))

    @action(detail=False, methods=["post"], url_path="simulate-crisis")
    def simulate_crisis(self, request):
        """Déclenche un scénario de crise simulée avec réactions automatisées."""
        mission_id = request.data.get("mission")
        mission = (
            Mission.objects.filter(pk=mission_id).first()
            if mission_id
            else Mission.objects.order_by("-started_at").first()
        )
        if mission is None:
            return Response(
                {"detail": "Aucune mission active trouvée."},
                status=status.HTTP_404_NOT_FOUND,
            )
        scenario = request.data.get("scenario", "")
        try:
            result = trigger_crisis_scenario(mission, scenario, request.user)
        except ValueError as exc:
            return Response({"detail": str(exc)}, status=status.HTTP_400_BAD_REQUEST)
        return Response(result, status=status.HTTP_201_CREATED)

    @action(detail=False, methods=["post"], url_path="reset-simulation")
    def reset_simulation(self, request):
        """Réinitialise les alertes simulées de crise et rétablit l'état nominal."""
        mission_id = request.data.get("mission")
        mission = (
            Mission.objects.filter(pk=mission_id).first()
            if mission_id
            else Mission.objects.order_by("-started_at").first()
        )
        if mission is None:
            return Response(
                {"detail": "Aucune mission active trouvée."},
                status=status.HTTP_404_NOT_FOUND,
            )
        return Response(reset_simulated_crises(mission))


class IncidentViewSet(viewsets.ModelViewSet):
    queryset = Incident.objects.select_related("mission", "alert", "reporter").all()
    serializer_class = IncidentSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        qs = super().get_queryset()
        mission_id = self.request.query_params.get("mission")
        status_param = self.request.query_params.get("status")
        if mission_id:
            qs = qs.filter(mission_id=mission_id)
        if status_param:
            qs = qs.filter(status=status_param)
        return qs

    def perform_create(self, serializer):
        serializer.save(reporter=self.request.user)
