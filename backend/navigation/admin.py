from django.contrib import admin

from .models import PositionLog, Waypoint

admin.site.register(Waypoint)
admin.site.register(PositionLog)
