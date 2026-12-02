"""Modèles de l'application accounts : utilisateurs et rôles opérationnels."""
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """Utilisateur Explorer Assist avec rôle mission (explorateur ou centre de contrôle)."""

    class Role(models.TextChoices):
        EXPLORER = "EXPLORER", "Explorateur"
        CONTROL_CENTER = "CONTROL_CENTER", "Centre de contrôle"
        ADMIN = "ADMIN", "Administrateur"

    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.EXPLORER,
    )
    callsign = models.CharField(
        max_length=40,
        blank=True,
        help_text="Indicatif radio ou identifiant terrain (ex: NOMAD-01)",
    )
    specialty = models.CharField(
        max_length=80,
        blank=True,
        help_text="Spécialité scientifique ou opérationnelle",
    )
    emergency_contact = models.CharField(
        max_length=120,
        blank=True,
        help_text="Contact d'urgence (nom / fréquence / téléphone)",
    )
    is_on_duty = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["username"]
        verbose_name = "Utilisateur"
        verbose_name_plural = "Utilisateurs"

    @property
    def is_control_center(self) -> bool:
        return self.role in {self.Role.CONTROL_CENTER, self.Role.ADMIN} or self.is_staff

    def __str__(self) -> str:
        label = self.callsign or self.get_full_name() or self.username
        return f"{label} ({self.get_role_display()})"
