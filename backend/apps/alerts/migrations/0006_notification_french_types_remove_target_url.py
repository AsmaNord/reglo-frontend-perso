from django.db import migrations, models


def normalize_notification_types(apps, schema_editor):
    Notification = apps.get_model("alerts", "Notification")
    Notification.objects.filter(notification_type="new_journal_manager").update(
        notification_type="NEW_JOURNAL"
    )
    Notification.objects.filter(notification_type="new_journal_collaborator").update(
        notification_type="NEW_JOURNAL"
    )
    Notification.objects.filter(notification_type="import_warning").update(
        notification_type="IMPORT_WARNING"
    )
    Notification.objects.filter(notification_type="import_no_company_match").update(
        notification_type="IMPORT_SUCCESS"
    )


class Migration(migrations.Migration):

    dependencies = [
        ("alerts", "0005_import_notification_fields"),
    ]

    operations = [
        migrations.RunPython(normalize_notification_types, migrations.RunPython.noop),
        migrations.RemoveField(
            model_name="notification",
            name="target_url",
        ),
        migrations.AlterField(
            model_name="notification",
            name="notification_type",
            field=models.CharField(
                choices=[
                    ("ASSIGNMENT", "Nouvelle Mission"),
                    ("SUBMISSION", "Rapport à Valider"),
                    ("NEW_JOURNAL", "Nouveau Journal Officiel"),
                    ("IMPORT_WARNING", "Avertissement d'import"),
                    ("IMPORT_SUCCESS", "Import réussi"),
                    ("SYSTEM_ALERT", "Alerte système"),
                ],
                max_length=40,
            ),
        ),
    ]
