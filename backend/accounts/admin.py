from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin

from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ("username", "callsign", "role", "is_on_duty", "is_staff")
    list_filter = ("role", "is_on_duty", "is_staff")
    fieldsets = BaseUserAdmin.fieldsets + (
        ("Profil Explorer Assist", {
            "fields": ("role", "callsign", "specialty", "emergency_contact", "is_on_duty")
        }),
    )
