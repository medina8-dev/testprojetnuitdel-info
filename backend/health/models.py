"""Modèles de l'application health : constantes vitales, seuils et anomalies."""
from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from missions.models import Mission


class HealthThreshold(models.Model):
    """Seuils configurables de détection des anomalies physiologiques."""

    mission = models.OneToOneField(
        Mission, on_delete=models.CASCADE, related_name="health_threshold"
    )
    min_heart_rate = models.PositiveIntegerField(default=50)
    max_heart_rate = models.PositiveIntegerField(default=145)
    min_body_temp_c = models.FloatField(default=35.8)
    max_body_temp_c = models.FloatField(default=38.2)
    min_spo2_pct = models.PositiveIntegerField(default=92)
    min_hydration_pct = models.PositiveIntegerField(default=45)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "Seuil de santé"
        verbose_name_plural = "Seuils de santé"

    def evaluate(self, metric: "HealthMetric") -> tuple[bool, str]:
        """Évalue une mesure et retourne (is_anomaly, reason)."""
        reasons = []
        if metric.heart_rate_bpm < self.min_heart_rate:
            reasons.append(f"Bradycardie ({metric.heart_rate_bpm} bpm < {self.min_heart_rate})")
        elif metric.heart_rate_bpm > self.max_heart_rate:
            reasons.append(f"Tachycardie ({metric.heart_rate_bpm} bpm > {self.max_heart_rate})")

        if metric.body_temp_c < self.min_body_temp_c:
            reasons.append(f"Hypothermie ({metric.body_temp_c:.1f}°C < {self.min_body_temp_c}°C)")
        elif metric.body_temp_c > self.max_body_temp_c:
            reasons.append(f"Hyperthermie ({metric.body_temp_c:.1f}°C > {self.max_body_temp_c}°C)")

        if metric.spo2_pct < self.min_spo2_pct:
            reasons.append(f"SpO2 basse ({metric.spo2_pct}% < {self.min_spo2_pct}%)")

        if metric.hydration_pct < self.min_hydration_pct:
            reasons.append(f"Déshydratation ({metric.hydration_pct}% < {self.min_hydration_pct}%)")

        return bool(reasons), " ; ".join(reasons)

    def __str__(self) -> str:
        return f"Seuils {self.mission.code}"


class HealthMetric(models.Model):
    """Mesure physiologique horodatée de l'explorateur."""

    class ActivityLevel(models.TextChoices):
        REST = "REST", "Repos"
        MODERATE = "MODERATE", "Modérée"
        INTENSE = "INTENSE", "Intense"
        CRITICAL = "CRITICAL", "Surcharge critique"

    mission = models.ForeignKey(
        Mission, on_delete=models.CASCADE, related_name="health_metrics"
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="health_metrics",
    )
    heart_rate_bpm = models.PositiveIntegerField(
        validators=[MinValueValidator(25), MaxValueValidator(240)]
    )
    body_temp_c = models.FloatField(
        validators=[MinValueValidator(30.0), MaxValueValidator(44.0)]
    )
    spo2_pct = models.PositiveIntegerField(
        default=98, validators=[MinValueValidator(50), MaxValueValidator(100)]
    )
    activity_level = models.CharField(
        max_length=20, choices=ActivityLevel.choices, default=ActivityLevel.MODERATE
    )
    hydration_pct = models.PositiveIntegerField(
        default=75, validators=[MinValueValidator(0), MaxValueValidator(100)]
    )
    fatigue_score = models.PositiveIntegerField(
        default=25, validators=[MinValueValidator(0), MaxValueValidator(100)]
    )
    is_anomaly = models.BooleanField(default=False)
    anomaly_reason = models.CharField(max_length=255, blank=True)
    source = models.CharField(max_length=80, default="Saisie manuelle")
    is_simulated = models.BooleanField(default=False)
    recorded_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-recorded_at"]
        verbose_name = "Mesure de santé"
        verbose_name_plural = "Mesures de santé"

    def save(self, *args, **kwargs):
        threshold = getattr(self.mission, "health_threshold", None)
        if threshold is not None:
            is_anom, reason = threshold.evaluate(self)
            self.is_anomaly = is_anom
            self.anomaly_reason = reason[:255]
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"Santé {self.heart_rate_bpm} bpm / {self.body_temp_c}°C"
