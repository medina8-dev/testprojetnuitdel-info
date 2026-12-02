from django.contrib import admin

from .models import Robot, RobotTelemetryLog

admin.site.register(Robot)
admin.site.register(RobotTelemetryLog)
