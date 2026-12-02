from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import EnvironmentReadingViewSet, MissionViewSet

router = DefaultRouter()
router.register("list", MissionViewSet, basename="mission")
router.register("environment", EnvironmentReadingViewSet, basename="environment-reading")

urlpatterns = [
    path("cockpit/", MissionViewSet.as_view({"get": "cockpit"}), name="mission-cockpit"),
    path("bootstrap/", MissionViewSet.as_view({"post": "bootstrap"}), name="mission-bootstrap"),
    path("explore-ai/", MissionViewSet.as_view({"post": "explore_ai"}), name="mission-explore-ai"),
    path("", include(router.urls)),
]
