from django.apps import AppConfig

class AlertsConfig(AppConfig):
    default_auto_field = 'django.db.models.BigAutoField'
    name = 'apps.alerts'

    def ready(self):
        # L'indentation ici est obligatoire
        from . import signals