"""Sérialiseurs de l'application equipment."""
from rest_framework import serializers

from .models import EquipmentItem, SortieCheck


class EquipmentItemSerializer(serializers.ModelSerializer):
    category_display = serializers.CharField(source="get_category_display", read_only=True)
    status_display = serializers.CharField(source="get_status_display", read_only=True)

    class Meta:
        model = EquipmentItem
        fields = [
            "id",
            "mission",
            "name",
            "category",
            "category_display",
            "serial_number",
            "battery_pct",
            "status",
            "status_display",
            "weight_kg",
            "last_checked_at",
            "notes",
        ]
        read_only_fields = ["id", "last_checked_at"]


class SortieCheckSerializer(serializers.ModelSerializer):
    readiness_display = serializers.CharField(source="get_readiness_status_display", read_only=True)
    inspector_username = serializers.CharField(source="inspector.username", read_only=True)
    auto_evaluate = serializers.BooleanField(write_only=True, required=False, default=False)

    class Meta:
        model = SortieCheck
        fields = [
            "id",
            "mission",
            "inspector",
            "inspector_username",
            "title",
            "destination",
            "planned_departure",
            "equipment_ok",
            "battery_ok",
            "reserves_ok",
            "weather_ok",
            "operational_score",
            "readiness_status",
            "readiness_display",
            "validated_for_departure",
            "checklist_snapshot",
            "notes",
            "created_at",
            "auto_evaluate",
        ]
        read_only_fields = ["id", "operational_score", "readiness_status", "created_at"]

    def create(self, validated_data):
        auto_evaluate = validated_data.pop("auto_evaluate", False)
        mission = validated_data["mission"]
        if auto_evaluate:
            items = mission.equipment_items.all()
            faulty_count = items.filter(status__in=["FAULTY", "MAINTENANCE"]).count()
            low_bat_count = items.filter(battery_pct__isnull=False, battery_pct__lt=35).count()
            resources = mission.resources.all()
            crit_res = sum(1 for r in resources if r.status == "CRITICAL")
            weather_safe = mission.wind_speed_kmh < 50 and mission.temperature_c < 47

            validated_data["equipment_ok"] = faulty_count == 0 and items.exists()
            validated_data["battery_ok"] = low_bat_count == 0
            validated_data["reserves_ok"] = crit_res == 0 and resources.exists()
            validated_data["weather_ok"] = weather_safe
            validated_data["checklist_snapshot"] = {
                "faulty_equipment": faulty_count,
                "low_battery_equipment": low_bat_count,
                "critical_resources": crit_res,
                "temperature_c": mission.temperature_c,
                "wind_speed_kmh": mission.wind_speed_kmh,
            }
        return super().create(validated_data)
