from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import PositionLogViewSet, WaypointViewSet

router = DefaultRouter()
router.register("waypoints", WaypointViewSet, basename="waypoint")
router.register("positions", PositionLogViewSet, basename="position-log")

urlpatterns = [path("", include(router.urls))]
