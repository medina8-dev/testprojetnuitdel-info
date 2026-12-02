from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import RobotTelemetryLogViewSet, RobotViewSet

router = DefaultRouter()
router.register("units", RobotViewSet, basename="robot")
router.register("telemetry", RobotTelemetryLogViewSet, basename="robot-telemetry")

urlpatterns = [path("", include(router.urls))]
