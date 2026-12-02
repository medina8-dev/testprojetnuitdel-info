"""Permissions partagées basées sur les rôles Explorer Assist."""
from rest_framework.permissions import BasePermission, SAFE_METHODS


class IsControlCenter(BasePermission):
    """Autorise uniquement les superviseurs du centre de contrôle et administrateurs."""

    message = "Accès réservé au centre de contrôle."

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_control_center)


class IsControlCenterOrReadOnly(BasePermission):
    """Lecture pour tout utilisateur connecté ; écriture réservée au centre de contrôle."""

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.method in SAFE_METHODS:
            return True
        return request.user.is_control_center
