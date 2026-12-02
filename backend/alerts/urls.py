from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import AlertViewSet, IncidentViewSet

router = DefaultRouter()
router.register("items", AlertViewSet, basename="alert")
router.register("incidents", IncidentViewSet, basename="incident")

urlpatterns = [path("", include(router.urls))]
