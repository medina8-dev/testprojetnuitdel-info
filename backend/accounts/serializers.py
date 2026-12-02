"""Sérialiseurs pour l'authentification JWT et la gestion des utilisateurs."""
from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

User = get_user_model()


class UserSerializer(serializers.ModelSerializer):
    """Représentation publique d'un utilisateur Explorer Assist."""

    role_display = serializers.CharField(source="get_role_display", read_only=True)
    is_control_center = serializers.BooleanField(read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "email",
            "first_name",
            "last_name",
            "role",
            "role_display",
            "is_control_center",
            "callsign",
            "specialty",
            "emergency_contact",
            "is_on_duty",
            "last_login",
        ]
        read_only_fields = ["id", "role", "last_login"]


class RegisterSerializer(serializers.ModelSerializer):
    """Inscription sécurisée (sans élévation vers le rôle ADMIN)."""

    password = serializers.CharField(write_only=True, min_length=8)
    password_confirm = serializers.CharField(write_only=True)
    role = serializers.ChoiceField(
        choices=[User.Role.EXPLORER, User.Role.CONTROL_CENTER],
        default=User.Role.EXPLORER,
    )

    class Meta:
        model = User
        fields = [
            "username",
            "email",
            "first_name",
            "last_name",
            "password",
            "password_confirm",
            "role",
            "callsign",
            "specialty",
            "emergency_contact",
        ]

    def validate(self, attrs):
        if attrs["password"] != attrs["password_confirm"]:
            raise serializers.ValidationError(
                {"password_confirm": "Les mots de passe ne correspondent pas."}
            )
        validate_password(attrs["password"])
        return attrs

    def create(self, validated_data):
        validated_data.pop("password_confirm")
        password = validated_data.pop("password")
        user = User(**validated_data)
        user.set_password(password)
        user.save()
        return user


class ExplorerTokenObtainPairSerializer(TokenObtainPairSerializer):
    """Ajoute les informations du profil dans la réponse de connexion JWT."""

    def validate(self, attrs):
        data = super().validate(attrs)
        data["user"] = UserSerializer(self.user).data
        return data
