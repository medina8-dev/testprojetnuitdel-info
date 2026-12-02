from django.contrib import admin

from .models import HealthMetric, HealthThreshold

admin.site.register(HealthThreshold)
admin.site.register(HealthMetric)
