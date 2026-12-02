from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import ResourceLogViewSet, ResourceViewSet

router = DefaultRouter()
router.register("items", ResourceViewSet, basename="resource")
router.register("logs", ResourceLogViewSet, basename="resource-log")

urlpatterns = [path("", include(router.urls))]
