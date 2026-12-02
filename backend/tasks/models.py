"""Modèles de l'application tasks : check-list, priorités et historique."""
from django.conf import settings
from django.db import models
from django.utils import timezone

from missions.models import Mission


class Task(models.Model):
    """Tâche opérationnelle de la check-list de mission."""

    class Category(models.TextChoices):
        SAFETY = "SAFETY", "Sécurité"
        PREPARATION = "PREPARATION", "Préparation sortie"
        MAINTENANCE = "MAINTENANCE", "Maintenance"
        SCIENCE = "SCIENCE", "Relevé scientifique"
        LOGISTICS = "LOGISTICS", "Logistique"

    class Priority(models.TextChoices):
        LOW = "LOW", "Basse"
        MEDIUM = "MEDIUM", "Moyenne"
        HIGH = "HIGH", "Haute"
        CRITICAL = "CRITICAL", "Critique"

    class Status(models.TextChoices):
        TODO = "TODO", "À faire"
        IN_PROGRESS = "IN_PROGRESS", "En cours"
        DONE = "DONE", "Terminée"

    mission = models.ForeignKey(
        Mission, on_delete=models.CASCADE, related_name="tasks"
    )
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tasks",
    )
    title = models.CharField(max_length=160)
    description = models.TextField(blank=True)
    category = models.CharField(
        max_length=20, choices=Category.choices, default=Category.PREPARATION
    )
    priority = models.CharField(
        max_length=20, choices=Priority.choices, default=Priority.MEDIUM
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.TODO
    )
    due_at = models.DateTimeField(null=True, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["status", "-due_at", "-created_at"]
        verbose_name = "Tâche"
        verbose_name_plural = "Tâches"

    @property
    def is_overdue(self) -> bool:
        if self.status == self.Status.DONE or self.due_at is None:
            return False
        return self.due_at < timezone.now()

    def save(self, *args, **kwargs):
        if self.status == self.Status.DONE and self.completed_at is None:
            self.completed_at = timezone.now()
        elif self.status != self.Status.DONE:
            self.completed_at = None
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return f"[{self.priority}] {self.title}"
