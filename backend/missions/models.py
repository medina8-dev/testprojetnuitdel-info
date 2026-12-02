"""Modèles de l'application missions : missions d'exploration et relevés météo."""
from django.conf import settings
from django.db import models


class Mission(models.Model):
    """Mission d'exploration active ou planifiée."""

    class Status(models.TextChoices):
        PLANNING = "PLANNING", "En préparation"
        ACTIVE = "ACTIVE", "Active"
        CRITICAL = "CRITICAL", "Alerte critique"
        COMPLETED = "COMPLETED", "Terminée"

    code = models.CharField(max_length=30, unique=True)
    title = models.CharField(max_length=140)
    location_name = models.CharField(max_length=140)
    environment_type = models.CharField(max_length=80, default="Désert aride")
    status = models.CharField(max_length=20, choices=Status.choices, default=Status.ACTIVE)
    explorer = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="missions",
    )
    base_latitude = models.FloatField(default=31.1245)
    base_longitude = models.FloatField(default=-4.0123)
    temperature_c = models.FloatField(default=38.5)
    humidity_pct = models.FloatField(default=16.0)
    wind_speed_kmh = models.FloatField(default=22.0)
    weather_condition = models.CharField(max_length=80, default="Ciel dégagé — vent modéré")
    is_weather_simulated = models.BooleanField(
        default=True,
        help_text="Indique si les données météo actuelles sont simulées",
    )
    notes = models.TextField(blank=True)
    started_at = models.DateTimeField(auto_now_add=True)
    target_end_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-started_at"]
        verbose_name = "Mission"
        verbose_name_plural = "Missions"

    def __str__(self) -> str:
        return f"{self.code} — {self.title}"


class EnvironmentReading(models.Model):
    """Historique des relevés environnementaux d'une mission."""

    mission = models.ForeignKey(
        Mission, on_delete=models.CASCADE, related_name="environment_readings"
    )
    temperature_c = models.FloatField()
    humidity_pct = models.FloatField()
    wind_speed_kmh = models.FloatField()
    uv_index = models.FloatField(default=8.0)
    pressure_hpa = models.FloatField(default=1013.0)
    source = models.CharField(max_length=60, default="Station météo camp / simulation")
    is_simulated = models.BooleanField(default=True)
    recorded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-recorded_at"]
        verbose_name = "Relevé environnemental"
        verbose_name_plural = "Relevés environnementaux"

    def __str__(self) -> str:
        return f"{self.mission.code} @ {self.recorded_at:%Y-%m-%d %H:%M}"
