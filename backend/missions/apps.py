import os
import sys

from django.apps import AppConfig
from django.db.models.signals import post_migrate


def _auto_seed(sender, **kwargs):
    """Peuple automatiquement une base vide après ``migrate`` (désactivable).

    Sans cela, oublier ``seed_explorer_assist`` laissait l'application sans
    comptes de démonstration ni mission : seule la page de connexion s'affichait.
    """
    if os.environ.get("EXPLORER_ASSIST_AUTO_SEED", "1").lower() in ("0", "false", "no"):
        return
    if "test" in sys.argv:
        return
    from .demo_data import seed_demo_data
    from .models import Mission

    using = kwargs.get("using", "default")
    if Mission.objects.using(using).exists():
        return
    if seed_demo_data():
        print("Explorer Assist : base vide détectée, données de démonstration créées "
              "(explorer / Explorer2026! et control / Control2026!).")


class MissionsConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'missions'

    def ready(self):
        post_migrate.connect(_auto_seed, sender=self, dispatch_uid="explorer_assist_auto_seed")
