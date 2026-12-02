"""Vues REST de l'application navigation."""
from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from .models import PositionLog, Waypoint
from .serializers import PositionLogSerializer, WaypointSerializer


class WaypointViewSet(viewsets.ModelViewSet):
    queryset = Waypoint.objects.select_related("mission").all()
    serializer_class = WaypointSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        qs = super().get_queryset()
        mission_id = self.request.query_params.get("mission")
        wp_type = self.request.query_params.get("type")
        if mission_id:
            qs = qs.filter(mission_id=mission_id)
        if wp_type:
            qs = qs.filter(waypoint_type=wp_type)
        return qs


class PositionLogViewSet(viewsets.ModelViewSet):
    queryset = PositionLog.objects.select_related("mission", "user").all()
    serializer_class = PositionLogSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        qs = super().get_queryset()
        mission_id = self.request.query_params.get("mission")
        if mission_id:
            qs = qs.filter(mission_id=mission_id)
        return qs

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)
