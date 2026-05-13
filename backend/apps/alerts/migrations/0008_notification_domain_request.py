from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("alerts", "0007_merge_20260513_0201"),
    ]

    operations = [
        migrations.AlterField(
            model_name="notification",
            name="notification_type",
            field=models.CharField(
                choices=[
                    ("ASSIGNMENT", "Nouvelle Mission"),
                    ("REJECTION", "Correction Requise"),
                    ("URGENT", "Priorité Haute"),
                    ("SUBMISSION", "Rapport à Valider"),
                    ("REMINDER", "Échéance"),
                    ("STATS", "Statistiques"),
                    ("NEW_JOURNAL", "Nouveau Journal Officiel"),
                    ("IMPORT_WARNING", "Avertissement d'import"),
                    ("IMPORT_SUCCESS", "Import réussi"),
                    ("SYSTEM_ALERT", "Alerte système"),
                    ("DOMAIN_REQUEST", "Demande de domaines"),
                ],
                max_length=40,
            ),
        ),
    ]
