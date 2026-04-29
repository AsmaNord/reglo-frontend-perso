# Generated manually for manager invitation roles.

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0009_alter_user_role"),
    ]

    operations = [
        migrations.AlterField(
            model_name="companyinvitation",
            name="role",
            field=models.CharField(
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
