"""Vues REST de l'application missions et synthèse cockpit."""
from django.utils import timezone
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from accounts.permissions import IsControlCenterOrReadOnly
from alerts.models import Alert, Incident
from alerts.serializers import AlertSerializer, IncidentSerializer
from equipment.models import EquipmentItem, SortieCheck
from equipment.serializers import EquipmentItemSerializer, SortieCheckSerializer
from health.models import HealthMetric, HealthThreshold
from health.serializers import HealthMetricSerializer, HealthThresholdSerializer
from navigation.models import PositionLog, Waypoint
from navigation.serializers import PositionLogSerializer, WaypointSerializer
from resources.models import Resource
from resources.serializers import ResourceSerializer
from robots.models import Robot
from robots.serializers import RobotSerializer
from tasks.models import Task
from .demo_data import seed_demo_data
from .ai_assistant import answer_explore_ai, compute_resource_forecasts
from .models import EnvironmentReading, Mission
from .serializers import EnvironmentReadingSerializer, MissionSerializer


class MissionViewSet(viewsets.ModelViewSet):
    queryset = Mission.objects.select_related("explorer").all()
    serializer_class = MissionSerializer
    permission_classes = [IsControlCenterOrReadOnly]
    pagination_class = None

    def get_permissions(self):
        if self.action in ("cockpit", "explore_ai", "bootstrap"):
            return [IsAuthenticated()]
        return super().get_permissions()

    @action(detail=False, methods=["get"], permission_classes=[IsAuthenticated])
    def cockpit(self, request):
        """Synthèse temps réel pour le cockpit numérique et le centre de contrôle."""
        mission_id = request.query_params.get("mission")
        mission = (
            Mission.objects.filter(pk=mission_id).first()
            if mission_id
            else Mission.objects.filter(status__in=[Mission.Status.ACTIVE, Mission.Status.CRITICAL]).first()
            or Mission.objects.first()
        )
        if mission is None:
            return Response(
                {
                    "detail": "Aucune mission disponible. Initialisez la mission de démonstration "
                    "ou créez une mission depuis le centre de contrôle.",
                    "code": "no_mission",
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        env_readings = list(mission.environment_readings.all()[:12])[::-1]
        latest_position = PositionLog.objects.filter(mission=mission).first()
        waypoints = Waypoint.objects.filter(mission=mission, is_active=True)

        health_history = list(HealthMetric.objects.filter(mission=mission)[:12])[::-1]
        latest_health = health_history[-1] if health_history else None
        threshold = HealthThreshold.objects.filter(mission=mission).first()

        resources = Resource.objects.filter(mission=mission)
        robots = Robot.objects.filter(mission=mission)
        active_alerts = Alert.objects.filter(
            mission=mission, status__in=[Alert.Status.ACTIVE, Alert.Status.ACKNOWLEDGED]
        )
        recent_incidents = Incident.objects.filter(mission=mission)[:5]

        tasks_qs = Task.objects.filter(mission=mission)
        now = timezone.now()
        overdue_count = tasks_qs.filter(due_at__lt=now).exclude(status=Task.Status.DONE).count()
        tasks_summary = {
            "total": tasks_qs.count(),
            "todo": tasks_qs.filter(status=Task.Status.TODO).count(),
            "in_progress": tasks_qs.filter(status=Task.Status.IN_PROGRESS).count(),
            "done": tasks_qs.filter(status=Task.Status.DONE).count(),
            "overdue": overdue_count,
        }

        equipment_qs = EquipmentItem.objects.filter(mission=mission)
        latest_sortie = SortieCheck.objects.filter(mission=mission).first()

        return Response(
            {
                "mission": MissionSerializer(mission).data,
                "environment_history": EnvironmentReadingSerializer(env_readings, many=True).data,
                "latest_position": PositionLogSerializer(latest_position).data
                if latest_position
                else None,
                "waypoints": WaypointSerializer(waypoints, many=True).data,
                "latest_health": HealthMetricSerializer(latest_health).data
                if latest_health
                else None,
                "health_threshold": HealthThresholdSerializer(threshold).data
                if threshold
                else None,
                "health_history": HealthMetricSerializer(health_history, many=True).data,
                "resources": ResourceSerializer(resources, many=True).data,
                "resource_forecasts": compute_resource_forecasts(mission, latest_health),
                "robots": RobotSerializer(robots, many=True).data,
                "active_alerts": AlertSerializer(active_alerts, many=True).data,
                "recent_incidents": IncidentSerializer(recent_incidents, many=True).data,
                "tasks_summary": tasks_summary,
                "equipment_items": EquipmentItemSerializer(equipment_qs, many=True).data,
                "latest_sortie": SortieCheckSerializer(latest_sortie).data
                if latest_sortie
                else None,
            }
        )

    @action(detail=False, methods=["post"], permission_classes=[IsAuthenticated])
    def bootstrap(self, request):
        """Crée la mission de démonstration lorsque la base ne contient aucune mission."""
        if Mission.objects.exists():
            return Response(
                {"detail": "Une mission existe déjà.", "created": False},
                status=status.HTTP_200_OK,
            )
        seed_demo_data()
        mission = Mission.objects.first()
        return Response(
            {"created": True, "mission": MissionSerializer(mission).data},
            status=status.HTTP_201_CREATED,
        )

    @action(detail=False, methods=["post"], permission_classes=[IsAuthenticated])
    def explore_ai(self, request):
        """Assistant intelligent EXPLORE AI exploitant exclusivement les données réelles."""
        mission_id = request.data.get("mission") or request.query_params.get("mission")
        mission = (
            Mission.objects.filter(pk=mission_id).first()
            if mission_id
            else Mission.objects.filter(status__in=[Mission.Status.ACTIVE, Mission.Status.CRITICAL]).first()
            or Mission.objects.first()
        )
        if mission is None:
            return Response(
                {"detail": "Aucune mission disponible pour l'analyse EXPLORE AI."},
                status=status.HTTP_404_NOT_FOUND,
            )
        question = str(request.data.get("question", "")).strip()
        if not question:
            return Response(
                {"detail": "Veuillez saisir une question pour EXPLORE AI."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(answer_explore_ai(mission, question))


class EnvironmentReadingViewSet(viewsets.ModelViewSet):
    queryset = EnvironmentReading.objects.select_related("mission").all()
    serializer_class = EnvironmentReadingSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = super().get_queryset()
        mission_id = self.request.query_params.get("mission")
        if mission_id:
            qs = qs.filter(mission_id=mission_id)
        return qs

    def perform_create(self, serializer):
        reading = serializer.save()
        mission = reading.mission
        mission.temperature_c = reading.temperature_c
        mission.humidity_pct = reading.humidity_pct
        mission.wind_speed_kmh = reading.wind_speed_kmh
        mission.is_weather_simulated = reading.is_simulated
        mission.save(
            update_fields=[
                "temperature_c",
                "humidity_pct",
                "wind_speed_kmh",
                "is_weather_simulated",
                "updated_at",
            ]
        )
