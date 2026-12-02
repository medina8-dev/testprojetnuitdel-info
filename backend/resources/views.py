"""Vues REST de l'application resources."""
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from alerts.models import Alert
from .models import Resource, ResourceLog
from .serializers import ResourceLogSerializer, ResourceSerializer


def _trigger_resource_alert_if_needed(resource: Resource, user):
    if resource.status != "CRITICAL":
        return
    already_active = Alert.objects.filter(
        mission=resource.mission,
        category=Alert.Category.RESOURCE,
        status=Alert.Status.ACTIVE,
        title__icontains=resource.name,
    ).exists()
    if already_active:
        return
    Alert.objects.create(
        mission=resource.mission,
        created_by=user,
        title=f"Seuil critique atteint : {resource.name}",
        message=(
            f"Niveau restant : {resource.current_amount:.1f} {resource.unit} "
            f"({resource.percentage}% — seuil critique {resource.critical_threshold} {resource.unit})."
        ),
        severity=Alert.Severity.CRITICAL,
        category=Alert.Category.RESOURCE,
        response_procedure=(
            "1. Réduire immédiatement la consommation et passer en mode économie.\n"
            "2. Vérifier le point de ravitaillement ou de secours le plus proche.\n"
            "3. Informer le centre de contrôle pour ajuster l'itinéraire."
        ),
        is_simulated=resource.is_simulated,
    )


class ResourceViewSet(viewsets.ModelViewSet):
    queryset = Resource.objects.select_related("mission").all()
    serializer_class = ResourceSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        qs = super().get_queryset()
        mission_id = self.request.query_params.get("mission")
        category = self.request.query_params.get("category")
        if mission_id:
            qs = qs.filter(mission_id=mission_id)
        if category:
            qs = qs.filter(category=category)
        return qs

    def perform_create(self, serializer):
        resource = serializer.save()
        _trigger_resource_alert_if_needed(resource, self.request.user)

    def perform_update(self, serializer):
        resource = serializer.save()
        _trigger_resource_alert_if_needed(resource, self.request.user)

    @action(detail=True, methods=["post"])
    def adjust(self, request, pk=None):
        """Ajuste une ressource (consommation négative ou réapprovisionnement positif)."""
        resource = self.get_object()
        try:
            delta = float(request.data.get("delta", 0))
        except (TypeError, ValueError):
            return Response(
                {"detail": "Le champ 'delta' doit être un nombre valide."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if delta == 0:
            return Response(
                {"detail": "La variation 'delta' ne peut pas être nulle."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        reason = str(request.data.get("reason", "")).strip() or (
            "Réapprovisionnement" if delta > 0 else "Consommation terrain"
        )
        new_amount = round(
            max(0.0, min(resource.max_capacity, resource.current_amount + delta)), 2
        )
        actual_delta = round(new_amount - resource.current_amount, 2)
        resource.current_amount = new_amount
        resource.save()

        ResourceLog.objects.create(
            resource=resource,
            delta_amount=actual_delta,
            resulting_amount=new_amount,
            reason=reason[:160],
            recorded_by=request.user,
        )
        _trigger_resource_alert_if_needed(resource, request.user)
        return Response(ResourceSerializer(resource).data)


class ResourceLogViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = ResourceLog.objects.select_related("resource", "recorded_by").all()
    serializer_class = ResourceLogSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = super().get_queryset()
        mission_id = self.request.query_params.get("mission")
        resource_id = self.request.query_params.get("resource")
        if mission_id:
            qs = qs.filter(resource__mission_id=mission_id)
        if resource_id:
            qs = qs.filter(resource_id=resource_id)
        return qs
