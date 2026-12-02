from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import EquipmentItemViewSet, SortieCheckViewSet

router = DefaultRouter()
router.register("items", EquipmentItemViewSet, basename="equipment-item")
router.register("sorties", SortieCheckViewSet, basename="sortie-check")

urlpatterns = [path("", include(router.urls))]
