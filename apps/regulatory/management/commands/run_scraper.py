from django.core.management.base import BaseCommand
from apps.regulatory.models import Source, Document, DocumentVersion
from django.utils.timezone import now


class Command(BaseCommand):
    help = "Simule le scraping et enregistre une loi de test"

    def handle(self, *args, **options):
        self.stdout.write(self.style.SUCCESS("--- Début du Scraper Reglo ---"))

        # 1. Création ou récupération de la source
        source, _ = Source.objects.get_or_create(
            name="Journal Officiel", defaults={"base_url": "https://www.joradp.dz"}
        )

        # 2. Simulation d'un document trouvé
        title = "Décret exécutif n° 26-01"

        doc, created = Document.objects.get_or_create(
            title=title,
            source=source,
            defaults={
                "publication_date": now().date(),
                "url": "https://www.joradp.dz/example",
            },
        )

        if created:
            # On ajoute une version textuelle
            DocumentVersion.objects.create(
                document=doc,
                language="fr",
                extracted_text="Ceci est le texte extrait automatiquement...",
                version_hash="hash_virtuel_123",
            )
            self.stdout.write(self.style.SUCCESS(f"Succès : '{title}' ajouté !"))
        else:
            self.stdout.write(self.style.WARNING(f"Info : '{title}' existe déjà."))

        self.stdout.write(self.style.SUCCESS("--- Fin du Scraper ---"))
