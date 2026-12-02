"""Modèles de l'application robots : unités autonomes QrX16 et CH2019."""
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone

from missions.models import Mission


class Robot(models.Model):
    """Robot compagnon déployé sur la mission (ex: QrX16, CH2019)."""

    class Status(models.TextChoices):
        ONLINE = "ONLINE", "En ligne"
        STANDBY = "STANDBY", "En veille"
        WARNING = "WARNING", "Alerte capteur"
        OFFLINE = "OFFLINE", "Hors ligne"
        MAINTENANCE = "MAINTENANCE", "Maintenance"

    mission = models.ForeignKey(
        Mission, on_delete=models.CASCADE, related_name="robots"
    )
    code = models.CharField(max_length=30)
    name = models.CharField(max_length=100)
    role_description = models.CharField(max_length=160)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.ONLINE
    )
    battery_pct = models.PositiveIntegerField(
        default=85, validators=[MinValueValidator(0), MaxValueValidator(100)]
    )
    signal_strength_pct = models.PositiveIntegerField(
        default=92, validators=[MinValueValidator(0), MaxValueValidator(100)]
    )
    latitude = models.FloatField(default=31.125)
    longitude = models.FloatField(default=-4.011)
    temperature_c = models.FloatField(default=41.0)
    last_communication_at = models.DateTimeField(default=timezone.now)
    sensor_alerts = models.JSONField(default=list, blank=True)
    is_simulated = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["code"]
        constraints = [
            # Le même modèle (ex: QrX16) peut être déployé sur plusieurs missions
            models.UniqueConstraint(fields=["mission", "code"], name="unique_robot_code_per_mission"),
        ]
        verbose_name = "Robot"
        verbose_name_plural = "Robots"

    def __str__(self) -> str:
        return f"{self.code} ({self.get_status_display()} — {self.battery_pct}%)"


# Modèles de robots proposés au déploiement (code, nom, rôle, réglages initiaux)
ROBOT_CATALOGUE = {
    "QrX16": {
        "name": "Éclaireur Quadrupède QrX16",
        "role_description": "Reconnaissance terrain, détection thermique et relais radio.",
        "battery_pct": 100,
        "signal_strength_pct": 95,
        "temperature_c": 38.0,
    },
    "CH2019": {
        "name": "Porteur Logistique CH2019",
        "role_description": "Transport d'eau, batteries auxiliaires et matériel médical.",
        "battery_pct": 100,
        "signal_strength_pct": 90,
        "temperature_c": 39.0,
    },
    "DR-05": {
        "name": "Drone de Reconnaissance DR-05",
        "role_description": "Survol aérien, cartographie des dunes et repérage des itinéraires.",
        "battery_pct": 100,
        "signal_strength_pct": 88,
        "temperature_c": 36.0,
    },
}
DEFAULT_FLEET = ("QrX16", "CH2019")


class RobotTelemetryLog(models.Model):
    """Historique de télémétrie d'un robot."""

    robot = models.ForeignKey(
        Robot, on_delete=models.CASCADE, related_name="telemetry_logs"
    )
    battery_pct = models.PositiveIntegerField()
    signal_strength_pct = models.PositiveIntegerField()
    latitude = models.FloatField()
    longitude = models.FloatField()
    status = models.CharField(max_length=20)
    temperature_c = models.FloatField(default=40.0)
    sensor_payload = models.JSONField(default=dict, blank=True)
    is_simulated = models.BooleanField(default=True)
    recorded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-recorded_at"]
        verbose_name = "Télémétrie robot"
        verbose_name_plural = "Télémétries robots"

    def __str__(self) -> str:
        return f"{self.robot.code} @ {self.recorded_at:%H:%M} ({self.battery_pct}%)"
