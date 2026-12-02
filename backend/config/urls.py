from django.contrib import admin
from django.urls import include, path
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from rest_framework.response import Response


@api_view(["GET"])
@permission_classes([AllowAny])
def ping(request):
    """Route publique pour vérifier que le backend répond."""
    return Response({"status": "ok", "service": "Explorer Assist API"})


urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/ping/", ping),
    path("api/auth/", include("accounts.urls")),
    path("api/missions/", include("missions.urls")),
    path("api/health/", include("health.urls")),
    path("api/resources/", include("resources.urls")),
    path("api/equipment/", include("equipment.urls")),
    path("api/tasks/", include("tasks.urls")),
    path("api/navigation/", include("navigation.urls")),
    path("api/robots/", include("robots.urls")),
    path("api/alerts/", include("alerts.urls")),
]
