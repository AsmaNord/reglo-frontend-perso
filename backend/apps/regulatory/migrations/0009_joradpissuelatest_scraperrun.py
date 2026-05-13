# Generated manually for the admin JORADP import flow.

from django.db import migrations, models
import django.db.models.deletion


KNOWN_LAST_ISSUES = {
    1964: 64,
    1965: 108,
    1966: 111,
    1967: 107,
    1968: 106,
    1969: 110,
    1970: 109,
    1971: 108,
    1972: 104,
    1973: 104,
    1974: 105,
    1975: 105,
    1976: 106,
    1977: 83,
    1978: 55,
    1979: 53,
    1980: 54,
    1981: 53,
    1982: 57,
    1983: 56,
    1984: 72,
    1985: 57,
    1986: 56,
    1987: 55,
    1988: 54,
    1989: 55,
    1990: 57,
    1991: 70,
    1992: 93,
    1993: 88,
    1994: 87,
    1995: 82,
    1996: 85,
    1997: 89,
    1998: 98,
    1999: 94,
    2000: 82,
    2001: 82,
    2002: 89,
    2003: 84,
    2004: 85,
    2005: 85,
    2006: 85,
    2007: 82,
    2008: 74,
    2009: 78,
    2010: 80,
    2011: 72,
    2012: 72,
    2013: 66,
    2014: 78,
    2015: 72,
    2016: 78,
    2017: 77,
    2018: 79,
    2019: 82,
    2020: 83,
    2021: 100,
    2022: 90,
    2023: 86,
    2024: 88,
    2025: 88,
}


def seed_known_latest(apps, schema_editor):
    JoradpIssueLatest = apps.get_model("regulatory", "JoradpIssueLatest")
    for year, latest in KNOWN_LAST_ISSUES.items():
        JoradpIssueLatest.objects.update_or_create(
            year=year,
            language="all",
            defaults={
                "latest_issue_number": latest,
                "is_complete_year": True,
            },
        )


def remove_seeded_known_latest(apps, schema_editor):
    JoradpIssueLatest = apps.get_model("regulatory", "JoradpIssueLatest")
    JoradpIssueLatest.objects.filter(
        language="all",
        year__in=KNOWN_LAST_ISSUES.keys(),
        is_complete_year=True,
    ).delete()


class Migration(migrations.Migration):

    dependencies = [
        ("regulatory", "0008_companylegaltextmatch_status_archive"),
    ]

    operations = [
        migrations.CreateModel(
            name="JoradpIssueLatest",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("year", models.IntegerField()),
                ("language", models.CharField(max_length=10)),
                ("latest_issue_number", models.IntegerField(blank=True, null=True)),
                ("is_complete_year", models.BooleanField(default=False)),
                ("verified_at", models.DateTimeField(blank=True, null=True)),
                ("updated_at", models.DateTimeField(auto_now=True)),
            ],
            options={
                "indexes": [
                    models.Index(fields=["year", "language"], name="regulatory__year_d43750_idx"),
                    models.Index(fields=["is_complete_year"], name="regulatory__is_comp_198eac_idx"),
                ],
                "unique_together": {("year", "language")},
            },
        ),
        migrations.CreateModel(
            name="ScraperRun",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("year", models.IntegerField()),
                ("language", models.CharField(max_length=10)),
                ("issue_number", models.IntegerField(blank=True, null=True)),
                ("ocr_mode", models.CharField(default="auto", max_length=20)),
                ("mode", models.CharField(default="manual", max_length=20)),
                ("started_at", models.DateTimeField(auto_now_add=True)),
                ("finished_at", models.DateTimeField(blank=True, null=True)),
                ("status", models.CharField(choices=[("success", "Success"), ("failed", "Failed"), ("partial", "Partial"), ("unknown", "Unknown")], default="unknown", max_length=20)),
                ("result", models.CharField(choices=[("downloaded", "Downloaded"), ("already_exists", "Already exists"), ("missing", "Missing"), ("unknown", "Unknown"), ("failed", "Failed")], default="unknown", max_length=20)),
                ("parsed_record_count", models.IntegerField(blank=True, null=True)),
                ("discovered_latest_issue_number", models.IntegerField(blank=True, null=True)),
                ("error_message", models.TextField(blank=True)),
                ("metadata", models.JSONField(blank=True, default=dict)),
                ("document", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="scraper_runs", to="regulatory.document")),
                ("document_version", models.ForeignKey(blank=True, null=True, on_delete=django.db.models.deletion.SET_NULL, related_name="scraper_runs", to="regulatory.documentversion")),
            ],
            options={
                "ordering": ["-started_at"],
                "indexes": [
                    models.Index(fields=["year", "language", "issue_number"], name="regulatory__year_c65727_idx"),
                    models.Index(fields=["status"], name="regulatory__status_175454_idx"),
                    models.Index(fields=["started_at"], name="regulatory__started_57f5a1_idx"),
                ],
            },
        ),
        migrations.RunPython(seed_known_latest, remove_seeded_known_latest),
    ]
