"""Modèles de l'application alerts : alertes sécurité, SOS et incidents."""
from django.conf import settings
from django.db import models
from django.utils import timezone

from missions.models import Mission


class Alert(models.Model):
    """Alerte opérationnelle ou signal SOS."""

    class Severity(models.TextChoices):
        INFO = "INFO", "Informative"
        URGENT = "URGENT", "Urgente"
        CRITICAL = "CRITICAL", "Critique"

    class Category(models.TextChoices):
        HEALTH = "HEALTH", "Santé"
        RESOURCE = "RESOURCE", "Ressource"
        WEATHER = "WEATHER", "Météo"
        ROBOT = "ROBOT", "Robot"
        NAVIGATION = "NAVIGATION", "Navigation"
        SECURITY = "SECURITY", "Sécurité"
        SOS = "SOS", "SOS"
        CRISIS_SIMULATION = "CRISIS_SIMULATION", "Simulation de crise"

    class Status(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        ACKNOWLEDGED = "ACKNOWLEDGED", "Prise en charge"
        RESOLVED = "RESOLVED", "Résolue"

    mission = models.ForeignKey(
        Mission, on_delete=models.CASCADE, related_name="alerts"
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_alerts",
    )
    title = models.CharField(max_length=160)
    message = models.TextField()
    severity = models.CharField(
        max_length=20, choices=Severity.choices, default=Severity.INFO
    )
    category = models.CharField(
        max_length=25, choices=Category.choices, default=Category.SECURITY
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.ACTIVE
    )
    latitude = models.FloatField(null=True, blank=True)
    longitude = models.FloatField(null=True, blank=True)
    response_procedure = models.TextField(blank=True)
    is_sos = models.BooleanField(default=False)
    is_simulated = models.BooleanField(default=False)
    crisis_code = models.CharField(max_length=40, blank=True)
    acknowledged_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="acknowledged_alerts",
    )
    acknowledged_at = models.DateTimeField(null=True, blank=True)
    resolved_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        verbose_name = "Alerte"
        verbose_name_plural = "Alertes"

    def acknowledge(self, user):
        self.status = self.Status.ACKNOWLEDGED
        self.acknowledged_by = user
        self.acknowledged_at = timezone.now()
        self.save()

    def resolve(self):
        self.status = self.Status.RESOLVED
        self.resolved_at = timezone.now()
        self.save()

    def __str__(self) -> str:
        return f"[{self.severity}] {self.title}"


class Incident(models.Model):
    """Journal d'incidents de terrain ou déclenchés par SOS."""

    class Status(models.TextChoices):
        OPEN = "OPEN", "Ouvert"
        INVESTIGATING = "INVESTIGATING", "En cours d'analyse"
        CLOSED = "CLOSED", "Clôturé"

    mission = models.ForeignKey(
        Mission, on_delete=models.CASCADE, related_name="incidents"
    )
    alert = models.ForeignKey(
        Alert,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="incidents",
    )
    reporter = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reported_incidents",
    )
    title = models.CharField(max_length=160)
    description = models.TextField()
    severity = models.CharField(
        max_length=20, choices=Alert.Severity.choices, default=Alert.Severity.URGENT
    )
    location_label = models.CharField(max_length=140, blank=True)
    latitude = models.FloatField(null=True, blank=True)
    longitude = models.FloatField(null=True, blank=True)
    action_taken = models.TextField(blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.OPEN
    )
    is_simulated = models.BooleanField(default=False)
    occurred_at = models.DateTimeField(auto_now_add=True)
    closed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-occurred_at"]
        verbose_name = "Incident"
        verbose_name_plural = "Incidents"

    def save(self, *args, **kwargs):
        if self.status == self.Status.CLOSED and self.closed_at is None:
            self.closed_at = timezone.now()
        elif self.status != self.Status.CLOSED:
            self.closed_at = None
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"{self.title} ({self.get_status_display()})"
