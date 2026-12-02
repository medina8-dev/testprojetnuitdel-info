"""Sérialiseurs de l'application navigation."""
from rest_framework import serializers

from .models import PositionLog, Waypoint


class WaypointSerializer(serializers.ModelSerializer):
    waypoint_type_display = serializers.CharField(
        source="get_waypoint_type_display", read_only=True
    )
    severity_display = serializers.CharField(source="get_severity_display", read_only=True)

    class Meta:
        model = Waypoint
        fields = [
            "id",
            "mission",
            "name",
            "waypoint_type",
            "waypoint_type_display",
            "latitude",
            "longitude",
            "radius_meters",
            "severity",
            "severity_display",
            "description",
            "order_index",
            "is_active",
            "created_at",
        ]
        read_only_fields = ["id", "created_at"]


class PositionLogSerializer(serializers.ModelSerializer):
    username = serializers.CharField(source="user.username", read_only=True)

    class Meta:
        model = PositionLog
        fields = [
            "id",
            "mission",
            "user",
            "username",
            "latitude",
            "longitude",
            "altitude_m",
            "heading_deg",
            "speed_kmh",
            "accuracy_m",
            "source",
            "is_simulated",
            "recorded_at",
        ]
        read_only_fields = ["id", "recorded_at"]
