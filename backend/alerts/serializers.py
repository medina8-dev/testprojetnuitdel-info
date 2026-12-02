"""Sérialiseurs de l'application alerts."""
from rest_framework import serializers

from .models import Alert, Incident


class AlertSerializer(serializers.ModelSerializer):
    severity_display = serializers.CharField(source="get_severity_display", read_only=True)
    category_display = serializers.CharField(source="get_category_display", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    acknowledged_by_username = serializers.CharField(
        source="acknowledged_by.username", read_only=True
    )

    class Meta:
        model = Alert
        fields = [
            "id",
            "mission",
            "created_by",
            "title",
            "message",
            "severity",
            "severity_display",
            "category",
            "category_display",
            "status",
            "status_display",
            "latitude",
            "longitude",
            "response_procedure",
            "is_sos",
            "is_simulated",
            "crisis_code",
            "acknowledged_by",
            "acknowledged_by_username",
            "acknowledged_at",
            "resolved_at",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "created_by",
            "acknowledged_by",
            "acknowledged_at",
            "resolved_at",
            "created_at",
        ]


class IncidentSerializer(serializers.ModelSerializer):
    severity_display = serializers.CharField(source="get_severity_display", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)
    reporter_username = serializers.CharField(source="reporter.username", read_only=True)

    class Meta:
        model = Incident
        fields = [
            "id",
            "mission",
            "alert",
            "reporter",
            "reporter_username",
            "title",
            "description",
            "severity",
            "severity_display",
            "location_label",
            "latitude",
            "longitude",
            "action_taken",
            "status",
            "status_display",
            "is_simulated",
            "occurred_at",
            "closed_at",
        ]
        read_only_fields = ["id", "reporter", "occurred_at", "closed_at"]
