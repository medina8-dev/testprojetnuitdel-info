"""Sérialiseurs de l'application robots."""
from rest_framework import serializers

from .models import Robot, RobotTelemetryLog


class RobotTelemetryLogSerializer(serializers.ModelSerializer):
    robot_code = serializers.CharField(source="robot.code", read_only=True)

    class Meta:
        model = RobotTelemetryLog
        fields = [
            "id",
            "robot",
            "robot_code",
            "battery_pct",
            "signal_strength_pct",
            "latitude",
            "longitude",
            "status",
            "temperature_c",
            "sensor_payload",
            "is_simulated",
            "recorded_at",
        ]
        read_only_fields = ["id", "recorded_at"]


class RobotSerializer(serializers.ModelSerializer):
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = Robot
        fields = [
            "id",
            "mission",
            "code",
            "name",
            "role_description",
            "status",
            "status_display",
            "battery_pct",
            "signal_strength_pct",
            "latitude",
            "longitude",
            "temperature_c",
            "last_communication_at",
            "sensor_alerts",
            "is_simulated",
            "updated_at",
        ]
        read_only_fields = ["id", "updated_at"]
