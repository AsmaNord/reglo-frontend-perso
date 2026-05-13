from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0014_user_domain_update_required_role_cleanup"),
    ]

    operations = [
        migrations.AddField(
            model_name="user",
            name="domain_request_attempts",
            field=models.PositiveSmallIntegerField(default=0),
        ),
        migrations.AddField(
            model_name="user",
            name="domain_request_status",
            field=models.CharField(
                choices=[
                    ("NONE", "Aucune demande"),
                    ("PENDING", "En attente"),
                    ("REFUSED", "Refusée"),
                ],
                default="NONE",
                max_length=20,
            ),
        ),
    ]
