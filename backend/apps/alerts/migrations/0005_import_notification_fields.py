# Generated manually for JORADP import notifications.

import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("alerts", "0004_notification"),
        ("core", "0012_seed_business_sectors"),
    ]

    operations = [
        migrations.AddField(
            model_name="notification",
            name="company",
            field=models.ForeignKey(
                blank=True,
                null=True,
                on_delete=django.db.models.deletion.CASCADE,
                related_name="notifications",
                to="core.company",
            ),
        ),
        migrations.AddField(
            model_name="notification",
            name="metadata",
            field=models.JSONField(blank=True, default=dict),
        ),
        migrations.AddField(
            model_name="notification",
            name="target_url",
            field=models.CharField(blank=True, max_length=255),
        ),
        migrations.AddField(
            model_name="notification",
            name="title",
            field=models.CharField(blank=True, max_length=255),
        ),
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
                    ("new_journal_manager", "New journal manager"),
                    ("new_journal_collaborator", "New journal collaborator"),
                    ("import_no_company_match", "Import without company match"),
                    ("import_warning", "Import warning"),
                ],
                max_length=40,
            ),
        ),
    ]
