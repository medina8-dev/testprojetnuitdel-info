from django.contrib import admin

from .models import Resource, ResourceLog

admin.site.register(Resource)
admin.site.register(ResourceLog)
