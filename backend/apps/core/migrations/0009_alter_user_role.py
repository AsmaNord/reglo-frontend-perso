# Generated manually for manager collaborator roles.

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0008_company_registration_number_unique"),
    ]

    operations = [
        migrations.AlterField(
            model_name="user",
            name="role",
            field=models.CharField(
                blank=True,
                choices=[
                    ("ADMIN", "Admin"),
                    ("MANAGER", "Manager"),
                    ("ANALYSTE", "Analyste"),
                    ("LECTEUR", "Lecteur"),
                    ("COLLABORATOR", "Collaborator"),
                ],
                max_length=50,
            ),
        ),
    ]
