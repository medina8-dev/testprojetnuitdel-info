"""Sérialiseurs de l'application missions."""
from rest_framework import serializers

from .models import EnvironmentReading, Mission


class EnvironmentReadingSerializer(serializers.ModelSerializer):
    class Meta:
        model = EnvironmentReading
        fields = [
            "id",
            "mission",
            "temperature_c",
            "humidity_pct",
            "wind_speed_kmh",
            "uv_index",
            "pressure_hpa",
            "source",
            "is_simulated",
            "recorded_at",
        ]
        read_only_fields = ["id", "recorded_at"]


class MissionSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    explorer_username = serializers.CharField(source="explorer.username", read_only=True)
    explorer_callsign = serializers.CharField(source="explorer.callsign", read_only=True)

    class Meta:
        model = Mission
        fields = [
            "id",
            "code",
            "title",
            "location_name",
            "environment_type",
            "status",
            "status_display",
            "explorer",
            "explorer_username",
            "explorer_callsign",
            "base_latitude",
            "base_longitude",
            "temperature_c",
            "humidity_pct",
            "wind_speed_kmh",
            "weather_condition",
            "is_weather_simulated",
            "notes",
            "started_at",
            "target_end_at",
            "updated_at",
        ]
        read_only_fields = ["id", "started_at", "updated_at"]
