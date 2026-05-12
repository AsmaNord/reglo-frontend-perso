from django.conf import settings
from django.db import migrations, models
import django.db.models.deletion


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0012_seed_business_sectors"),
        migrations.swappable_dependency(settings.AUTH_USER_MODEL),
    ]

    operations = [
        migrations.CreateModel(
            name="AdminActivityLog",
            fields=[
                (
                    "id",
                    models.BigAutoField(
                        auto_created=True,
                        primary_key=True,
                        serialize=False,
                        verbose_name="ID",
                    ),
                ),
                (
                    "activity_type",
                    models.CharField(
                        choices=[
                            ("USER_VALIDATED", "Utilisateur valide"),
                            ("COMPANY_ADDED", "Entreprise ajoutee"),
                            ("SCRAPER_LAUNCHED", "Scraper lance"),
                            ("IMPORT_COMPLETED", "Import termine"),
                            ("IMPORT_FAILED", "Import echoue"),
                            ("COMPANY_MODIFIED", "Entreprise modifiee"),
                            ("USER_MODIFIED", "Utilisateur modifie"),
                        ],
                        max_length=40,
                    ),
                ),
                ("title", models.CharField(max_length=255)),
                ("metadata", models.JSONField(blank=True, default=dict)),
                ("created_at", models.DateTimeField(auto_now_add=True)),
                (
                    "actor",
                    models.ForeignKey(
                        blank=True,
                        null=True,
                        on_delete=django.db.models.deletion.SET_NULL,
                        related_name="admin_activity_logs",
                        to=settings.AUTH_USER_MODEL,
                    ),
                ),
            ],
            options={
                "ordering": ["-created_at"],
                "indexes": [
                    models.Index(
                        fields=["activity_type"], name="core_admin_activity_type_idx"
                    ),
                    models.Index(fields=["created_at"], name="core_admin_created_idx"),
                ],
            },
        ),
    ]
