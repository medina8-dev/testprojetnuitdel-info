"""Vues d'authentification et de profil utilisateur."""
from django.contrib.auth import get_user_model
from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from .permissions import IsControlCenter
from .serializers import (
    ExplorerTokenObtainPairSerializer,
    RegisterSerializer,
    UserSerializer,
)

User = get_user_model()


class ExplorerTokenObtainPairView(TokenObtainPairView):
    """Connexion JWT retournant access, refresh et profil utilisateur."""

    serializer_class = ExplorerTokenObtainPairSerializer


class RegisterView(generics.CreateAPIView):
    """Inscription d'un explorateur ou d'un opérateur centre de contrôle."""

    queryset = User.objects.all()
    serializer_class = RegisterSerializer
    permission_classes = [permissions.AllowAny]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class MeView(APIView):
    """Consultation et mise à jour du profil de l'utilisateur connecté."""

    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(UserSerializer(request.user).data)

    def patch(self, request):
        serializer = UserSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)


class UserListView(generics.ListAPIView):
    """Liste des opérateurs et explorateurs (réservée au centre de contrôle)."""

    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [IsControlCenter]
    pagination_class = None
