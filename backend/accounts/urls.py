"""Routes de l'application accounts."""
from django.urls import path
from rest_framework_simplejwt.views import TokenRefreshView

from .views import ExplorerTokenObtainPairView, MeView, RegisterView, UserListView

urlpatterns = [
    path("token/", ExplorerTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("register/", RegisterView.as_view(), name="auth_register"),
    path("me/", MeView.as_view(), name="auth_me"),
    path("users/", UserListView.as_view(), name="auth_users"),
]
