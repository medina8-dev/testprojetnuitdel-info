"""Vues REST de l'application equipment."""
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import EquipmentItem, SortieCheck
from .serializers import EquipmentItemSerializer, SortieCheckSerializer


class EquipmentItemViewSet(viewsets.ModelViewSet):
    queryset = EquipmentItem.objects.select_related("mission").all()
    serializer_class = EquipmentItemSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        qs = super().get_queryset()
        mission_id = self.request.query_params.get("mission")
        if mission_id:
            qs = qs.filter(mission_id=mission_id)
        return qs


class SortieCheckViewSet(viewsets.ModelViewSet):
    queryset = SortieCheck.objects.select_related("mission", "inspector").all()
    serializer_class = SortieCheckSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        qs = super().get_queryset()
        mission_id = self.request.query_params.get("mission")
        if mission_id:
            qs = qs.filter(mission_id=mission_id)
        return qs

    def perform_create(self, serializer):
        serializer.save(inspector=self.request.user)

    @action(detail=True, methods=["post"])
    def validate_departure(self, request, pk=None):
        """Valide officiellement une sortie si l'état opérationnel n'est pas NO_GO."""
        sortie = self.get_object()
        sortie.compute_readiness()
        if sortie.readiness_status == SortieCheck.ReadinessStatus.NO_GO:
            return Response(
                {
                    "detail": (
                        "Départ bloqué (NO-GO) : le score opérationnel est insuffisant "
                        f"({sortie.operational_score}%). Corrigez les points bloquants."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )
        sortie.validated_for_departure = True
        sortie.inspector = request.user
        sortie.save()
        return Response(SortieCheckSerializer(sortie).data)
