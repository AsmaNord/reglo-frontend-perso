from django.db import migrations, models


def merge_language_specific_latest(apps, schema_editor):
    JoradpIssueLatest = apps.get_model("regulatory", "JoradpIssueLatest")
    years = set(JoradpIssueLatest.objects.values_list("year", flat=True))
    for year in years:
        rows = list(JoradpIssueLatest.objects.filter(year=year))
        latest = max(
            [row.latest_issue_number or 0 for row in rows],
            default=0,
        ) or None
        complete = any(row.is_complete_year for row in rows)
        verified_at = next((row.verified_at for row in rows if row.verified_at), None)
        keeper, _ = JoradpIssueLatest.objects.update_or_create(
            year=year,
            language="all",
            defaults={
                "latest_issue_number": latest,
                "is_complete_year": complete,
                "verified_at": verified_at,
            },
        )
        JoradpIssueLatest.objects.filter(year=year).exclude(id=keeper.id).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("regulatory", "0011_seed_known_fr_latest_1964_2002"),
    ]

    operations = [
        migrations.AlterField(
            model_name="joradpissuelatest",
            name="language",
            field=models.CharField(default="all", max_length=10),
        ),
        migrations.RunPython(merge_language_specific_latest, migrations.RunPython.noop),
    ]
