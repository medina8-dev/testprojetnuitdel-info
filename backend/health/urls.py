from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import HealthMetricViewSet, HealthThresholdViewSet

router = DefaultRouter()
router.register("metrics", HealthMetricViewSet, basename="health-metric")
router.register("thresholds", HealthThresholdViewSet, basename="health-threshold")

urlpatterns = [path("", include(router.urls))]
