"""Sérialiseurs de l'application resources."""
from rest_framework import serializers

from .models import Resource, ResourceLog


class ResourceLogSerializer(serializers.ModelSerializer):
    resource_name = serializers.CharField(source="resource.name", read_only=True)
    recorded_by_username = serializers.CharField(source="recorded_by.username", read_only=True)

    class Meta:
        model = ResourceLog
        fields = [
            "id",
            "resource",
            "resource_name",
            "delta_amount",
            "resulting_amount",
            "reason",
            "recorded_by",
            "recorded_by_username",
            "recorded_at",
        ]
        read_only_fields = ["id", "recorded_at"]


class ResourceSerializer(serializers.ModelSerializer):
    category_display = serializers.CharField(source="get_category_display", read_only=True)
    percentage = serializers.FloatField(read_only=True)
    estimated_hours_remaining = serializers.FloatField(read_only=True)
    status = serializers.CharField(read_only=True)

    class Meta:
        model = Resource
        fields = [
            "id",
            "mission",
            "category",
            "category_display",
            "name",
            "unit",
            "current_amount",
            "max_capacity",
            "warning_threshold",
            "critical_threshold",
            "hourly_burn_rate",
            "percentage",
            "estimated_hours_remaining",
            "status",
            "is_simulated",
            "updated_at",
        ]
        read_only_fields = ["id", "updated_at"]

    def validate(self, attrs):
        max_cap = attrs.get("max_capacity", getattr(self.instance, "max_capacity", 100.0))
        current = attrs.get("current_amount", getattr(self.instance, "current_amount", 0.0))
        warn = attrs.get("warning_threshold", getattr(self.instance, "warning_threshold", 0.0))
        crit = attrs.get("critical_threshold", getattr(self.instance, "critical_threshold", 0.0))
        if current > max_cap:
            raise serializers.ValidationError(
                {"current_amount": "La quantité actuelle ne peut pas dépasser la capacité maximale."}
            )
        if crit > warn:
            raise serializers.ValidationError(
                {"critical_threshold": "Le seuil critique doit être inférieur ou égal au seuil d'alerte."}
            )
        return attrs
