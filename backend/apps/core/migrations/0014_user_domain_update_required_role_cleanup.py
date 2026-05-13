from django.db import migrations, models


def migrate_collaborators_to_analysts(apps, schema_editor):
    User = apps.get_model("core", "User")
    CompanyInvitation = apps.get_model("core", "CompanyInvitation")
    User.objects.filter(role="COLLABORATOR").update(role="ANALYSTE")
    CompanyInvitation.objects.filter(role="COLLABORATOR").update(role="ANALYSTE")
    User.objects.filter(
        is_active=False,
        is_pending=False,
        company__verification_status="PENDING",
    ).update(is_pending=True)


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0013_adminactivitylog"),
    ]

    operations = [
        migrations.AddField(
            model_name="user",
            name="domain_update_required",
            field=models.BooleanField(default=False),
        ),
        migrations.RunPython(migrate_collaborators_to_analysts, migrations.RunPython.noop),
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
                ],
                max_length=50,
            ),
        ),
        migrations.AlterField(
            model_name="companyinvitation",
            name="role",
            field=models.CharField(
                choices=[
                    ("ADMIN", "Admin"),
                    ("MANAGER", "Manager"),
                    ("ANALYSTE", "Analyste"),
                    ("LECTEUR", "Lecteur"),
                ],
                max_length=50,
            ),
        ),
    ]
