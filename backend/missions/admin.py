from django.contrib import admin

from .models import EnvironmentReading, Mission

admin.site.register(Mission)
admin.site.register(EnvironmentReading)
