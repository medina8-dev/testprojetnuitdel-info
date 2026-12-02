"""Vues REST de l'application health."""
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from alerts.models import Alert
from .models import HealthMetric, HealthThreshold
from .serializers import HealthMetricSerializer, HealthThresholdSerializer


class HealthThresholdViewSet(viewsets.ModelViewSet):
    queryset = HealthThreshold.objects.select_related("mission").all()
    serializer_class = HealthThresholdSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        qs = super().get_queryset()
        mission_id = self.request.query_params.get("mission")
        if mission_id:
            qs = qs.filter(mission_id=mission_id)
        return qs


class HealthMetricViewSet(viewsets.ModelViewSet):
    queryset = HealthMetric.objects.select_related("mission", "user").all()
    serializer_class = HealthMetricSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = super().get_queryset()
        mission_id = self.request.query_params.get("mission")
        anomalies_only = self.request.query_params.get("anomalies")
        if mission_id:
            qs = qs.filter(mission_id=mission_id)
        if anomalies_only in ("1", "true", "True"):
            qs = qs.filter(is_anomaly=True)
        return qs

    def perform_create(self, serializer):
        metric = serializer.save(user=self.request.user)
        if metric.is_anomaly:
            Alert.objects.create(
                mission=metric.mission,
                created_by=self.request.user,
                title=f"Anomalie physiologique détectée ({metric.heart_rate_bpm} bpm / {metric.body_temp_c:.1f}°C)",
                message=metric.anomaly_reason or "Constantes vitales hors des seuils configurés.",
                severity=Alert.Severity.CRITICAL
                if (metric.body_temp_c >= 39.0 or metric.heart_rate_bpm >= 160 or metric.spo2_pct < 90)
                else Alert.Severity.URGENT,
                category=Alert.Category.HEALTH,
                response_procedure=(
                    "1. Mettre l'explorateur à l'ombre et réduire l'effort.\n"
                    "2. Hydratation fractionnée immédiate (250 ml toutes les 15 min).\n"
                    "3. Contrôler les constantes dans 10 min et notifier le centre de contrôle."
                ),
                is_simulated=metric.is_simulated,
            )
