"""Vues REST de l'application tasks."""
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Task
from .serializers import TaskSerializer


class TaskViewSet(viewsets.ModelViewSet):
    queryset = Task.objects.select_related("mission", "assigned_to").all()
    serializer_class = TaskSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = None

    def get_queryset(self):
        qs = super().get_queryset()
        mission_id = self.request.query_params.get("mission")
        status_param = self.request.query_params.get("status")
        priority = self.request.query_params.get("priority")
        overdue = self.request.query_params.get("overdue")

        if mission_id:
            qs = qs.filter(mission_id=mission_id)
        if status_param:
            qs = qs.filter(status=status_param)
        if priority:
            qs = qs.filter(priority=priority)
        if overdue in ("1", "true", "True"):
            qs = qs.filter(due_at__lt=timezone.now()).exclude(status=Task.Status.DONE)
        return qs

    def perform_create(self, serializer):
        if serializer.validated_data.get("assigned_to") is None:
            serializer.save(assigned_to=self.request.user)
        else:
            serializer.save()

    @action(detail=True, methods=["post"])
    def toggle(self, request, pk=None):
        """Bascule rapidement une tâche entre TODO et DONE."""
        task = self.get_object()
        task.status = Task.Status.TODO if task.status == Task.Status.DONE else Task.Status.DONE
        task.save()
        return Response(TaskSerializer(task).data)
