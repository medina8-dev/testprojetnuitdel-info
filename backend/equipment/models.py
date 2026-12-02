"""Modèles de l'application equipment : équipements et validations de sortie."""
from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from missions.models import Mission


class EquipmentItem(models.Model):
    """Matériel d'exploration suivi en inventaire."""

    class Category(models.TextChoices):
        COMM = "COMM", "Communication"
        NAV = "NAV", "Navigation"
        SURVIVAL = "SURVIVAL", "Survie"
        POWER = "POWER", "Énergie / Batteries"
        SENSOR = "SENSOR", "Capteurs"
        MEDICAL = "MEDICAL", "Médical"

    class Status(models.TextChoices):
        OPERATIONAL = "OPERATIONAL", "Opérationnel"
        DEGRADED = "DEGRADED", "Dégradé"
        FAULTY = "FAULTY", "En panne"
        MAINTENANCE = "MAINTENANCE", "Maintenance"

    mission = models.ForeignKey(
        Mission, on_delete=models.CASCADE, related_name="equipment_items"
    )
    name = models.CharField(max_length=120)
    category = models.CharField(max_length=20, choices=Category.choices)
    serial_number = models.CharField(max_length=60, blank=True)
    battery_pct = models.PositiveIntegerField(
        null=True,
        blank=True,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
        help_text="Laisser vide si l'équipement n'utilise pas de batterie",
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.OPERATIONAL
    )
    weight_kg = models.FloatField(default=0.5, validators=[MinValueValidator(0.0)])
    last_checked_at = models.DateTimeField(auto_now=True)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["category", "name"]
        verbose_name = "Équipement"
        verbose_name_plural = "Équipements"

    def __str__(self) -> str:
        return f"{self.name} ({self.get_status_display()})"


class SortieCheck(models.Model):
    """Évaluation et validation Go / No-Go avant une sortie sur le terrain."""

    class ReadinessStatus(models.TextChoices):
        GO = "GO", "Prêt au départ (GO)"
        CAUTION = "CAUTION", "Vigilance requise"
        NO_GO = "NO_GO", "Départ déconseillé (NO-GO)"

    mission = models.ForeignKey(
        Mission, on_delete=models.CASCADE, related_name="sortie_checks"
    )
    inspector = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sortie_checks",
    )
    title = models.CharField(max_length=140)
    destination = models.CharField(max_length=140)
    planned_departure = models.DateTimeField(null=True, blank=True)
    equipment_ok = models.BooleanField(default=False)
    battery_ok = models.BooleanField(default=False)
    reserves_ok = models.BooleanField(default=False)
    weather_ok = models.BooleanField(default=False)
    operational_score = models.PositiveIntegerField(default=0)
    readiness_status = models.CharField(
        max_length=20,
        choices=ReadinessStatus.choices,
        default=ReadinessStatus.NO_GO,
    )
    validated_for_departure = models.BooleanField(default=False)
    checklist_snapshot = models.JSONField(default=dict, blank=True)
    notes = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Validation de sortie"
        verbose_name_plural = "Validations de sortie"

    def compute_readiness(self):
        checks = [self.equipment_ok, self.battery_ok, self.reserves_ok, self.weather_ok]
        self.operational_score = int(round((sum(1 for c in checks if c) / len(checks)) * 100))
        if self.operational_score == 100:
            self.readiness_status = self.ReadinessStatus.GO
        elif self.operational_score >= 75:
            self.readiness_status = self.ReadinessStatus.CAUTION
        else:
            self.readiness_status = self.ReadinessStatus.NO_GO
            self.validated_for_departure = False

    def save(self, *args, **kwargs):
        self.compute_readiness()
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.title} — {self.readiness_status} ({self.operational_score}%)"
