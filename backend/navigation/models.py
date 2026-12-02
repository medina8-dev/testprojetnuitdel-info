"""Modèles de l'application navigation : points d'intérêt, zones et GPS."""
from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from missions.models import Mission


class Waypoint(models.Model):
    """Point ou zone cartographique de la mission."""

    class WaypointType(models.TextChoices):
        BASE_CAMP = "BASE_CAMP", "Camp de base"
        WAYPOINT = "WAYPOINT", "Étape d'itinéraire"
        RESCUE_POINT = "RESCUE_POINT", "Point de secours"
        WATER_POINT = "WATER_POINT", "Point d'eau"
        DANGER_ZONE = "DANGER_ZONE", "Zone dangereuse"

    class Severity(models.TextChoices):
        INFO = "INFO", "Info"
        WARNING = "WARNING", "Prudence"
        CRITICAL = "CRITICAL", "Danger élevé"

    mission = models.ForeignKey(
        Mission, on_delete=models.CASCADE, related_name="waypoints"
    )
    name = models.CharField(max_length=120)
    waypoint_type = models.CharField(max_length=20, choices=WaypointType.choices)
    latitude = models.FloatField(
        validators=[MinValueValidator(-90.0), MaxValueValidator(90.0)]
    )
    longitude = models.FloatField(
        validators=[MinValueValidator(-180.0), MaxValueValidator(180.0)]
    )
    radius_meters = models.PositiveIntegerField(default=150)
    severity = models.CharField(
        max_length=20, choices=Severity.choices, default=Severity.INFO
    )
    description = models.TextField(blank=True)
    order_index = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["order_index", "name"]
        verbose_name = "Point de navigation"
        verbose_name_plural = "Points de navigation"

    def __str__(self) -> str:
        return f"{self.name} ({self.get_waypoint_type_display()})"


class PositionLog(models.Model):
    """Trace GPS horodatée de l'explorateur."""

    mission = models.ForeignKey(
        Mission, on_delete=models.CASCADE, related_name="position_logs"
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="position_logs",
    )
    latitude = models.FloatField(
        validators=[MinValueValidator(-90.0), MaxValueValidator(90.0)]
    )
    longitude = models.FloatField(
        validators=[MinValueValidator(-180.0), MaxValueValidator(180.0)]
    )
    altitude_m = models.FloatField(default=720.0)
    heading_deg = models.FloatField(
        default=0.0, validators=[MinValueValidator(0.0), MaxValueValidator(360.0)]
    )
    speed_kmh = models.FloatField(default=0.0, validators=[MinValueValidator(0.0)])
    accuracy_m = models.FloatField(default=4.5, validators=[MinValueValidator(0.0)])
    source = models.CharField(max_length=60, default="Balise GPS / simulation")
    is_simulated = models.BooleanField(default=True)
    recorded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-recorded_at"]
        verbose_name = "Position GPS"
        verbose_name_plural = "Positions GPS"

    def __str__(self) -> str:
        return f"({self.latitude:.4f}, {self.longitude:.4f}) @ {self.recorded_at:%H:%M}"
