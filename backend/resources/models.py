"""Modèles de l'application resources : eau, nourriture, énergie et logs."""
from django.conf import settings
from django.core.validators import MinValueValidator
from django.db import models

from missions.models import Mission


class Resource(models.Model):
    """Ressource vitale suivie au cours de la mission."""

    class Category(models.TextChoices):
        WATER = "WATER", "Eau"
        FOOD = "FOOD", "Nourriture"
        ENERGY = "ENERGY", "Énergie / Batteries"
        MEDICAL = "MEDICAL", "Médical"
        OXYGEN = "OXYGEN", "Oxygène"

    mission = models.ForeignKey(
        Mission, on_delete=models.CASCADE, related_name="resources"
    )
    category = models.CharField(max_length=20, choices=Category.choices)
    name = models.CharField(max_length=100)
    unit = models.CharField(max_length=20, default="L")
    current_amount = models.FloatField(validators=[MinValueValidator(0.0)])
    max_capacity = models.FloatField(validators=[MinValueValidator(0.1)])
    warning_threshold = models.FloatField(validators=[MinValueValidator(0.0)])
    critical_threshold = models.FloatField(validators=[MinValueValidator(0.0)])
    hourly_burn_rate = models.FloatField(
        default=0.25,
        validators=[MinValueValidator(0.0)],
        help_text="Consommation moyenne par heure",
    )
    is_simulated = models.BooleanField(default=False)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["category", "name"]
        verbose_name = "Ressource"
        verbose_name_plural = "Ressources"

    @property
    def percentage(self) -> float:
        if self.max_capacity <= 0:
            return 0.0
        return round(min(100.0, max(0.0, (self.current_amount / self.max_capacity) * 100.0)), 1)

    @property
    def estimated_hours_remaining(self) -> float | None:
        if self.hourly_burn_rate <= 0:
            return None
        return round(self.current_amount / self.hourly_burn_rate, 1)

    @property
    def status(self) -> str:
        if self.current_amount <= self.critical_threshold:
            return "CRITICAL"
        if self.current_amount <= self.warning_threshold:
            return "WARNING"
        return "OK"

    def __str__(self) -> str:
        return f"{self.name} ({self.current_amount}/{self.max_capacity} {self.unit})"


class ResourceLog(models.Model):
    """Historique des consommations et réapprovisionnements."""

    resource = models.ForeignKey(
        Resource, on_delete=models.CASCADE, related_name="logs"
    )
    delta_amount = models.FloatField()
    resulting_amount = models.FloatField()
    reason = models.CharField(max_length=160, blank=True)
    recorded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
    )
    recorded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-recorded_at"]
        verbose_name = "Mouvement de ressource"
        verbose_name_plural = "Mouvements de ressources"

    def __str__(self) -> str:
        return f"{self.resource.name}: {self.delta_amount:+} {self.resource.unit}"
