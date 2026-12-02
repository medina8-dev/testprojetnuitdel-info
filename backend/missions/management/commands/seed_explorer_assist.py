"""Commande de peuplement initial (idempotente) pour Explorer Assist."""
from django.core.management.base import BaseCommand

from missions.demo_data import seed_demo_data


class Command(BaseCommand):
    help = "Peuple la base avec un jeu de données initial cohérent pour Explorer Assist."

    def handle(self, *args, **options):
        seed_demo_data(log=lambda msg: self.stdout.write(self.style.SUCCESS(msg)))
