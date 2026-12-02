"""Sérialiseurs de l'application health."""
from rest_framework import serializers

from .models import HealthMetric, HealthThreshold


class HealthThresholdSerializer(serializers.ModelSerializer):
    class Meta:
        model = HealthThreshold
        fields = [
            "id",
            "mission",
            "min_heart_rate",
            "max_heart_rate",
            "min_body_temp_c",
            "max_body_temp_c",
            "min_spo2_pct",
            "min_hydration_pct",
            "updated_at",
        ]
        read_only_fields = ["id", "updated_at"]

    def validate(self, attrs):
        min_hr = attrs.get("min_heart_rate", getattr(self.instance, "min_heart_rate", 50))
        max_hr = attrs.get("max_heart_rate", getattr(self.instance, "max_heart_rate", 145))
        if min_hr >= max_hr:
            raise serializers.ValidationError(
                {"max_heart_rate": "La fréquence cardiaque maximale doit dépasser le minimum."}
            )
        min_t = attrs.get("min_body_temp_c", getattr(self.instance, "min_body_temp_c", 35.8))
        max_t = attrs.get("max_body_temp_c", getattr(self.instance, "max_body_temp_c", 38.2))
        if min_t >= max_t:
            raise serializers.ValidationError(
                {"max_body_temp_c": "La température maximale doit dépasser le minimum."}
            )
        return attrs


class HealthMetricSerializer(serializers.ModelSerializer):
    activity_display = serializers.CharField(source="get_activity_level_display", read_only=True)
    username = serializers.CharField(source="user.username", read_only=True)

    class Meta:
        model = HealthMetric
        fields = [
            "id",
            "mission",
            "user",
            "username",
            "heart_rate_bpm",
            "body_temp_c",
            "spo2_pct",
            "activity_level",
            "activity_display",
            "hydration_pct",
            "fatigue_score",
            "is_anomaly",
            "anomaly_reason",
            "source",
            "is_simulated",
            "recorded_at",
        ]
        read_only_fields = ["id", "is_anomaly", "anomaly_reason", "recorded_at"]
