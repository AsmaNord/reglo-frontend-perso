# Generated manually to refresh known completed JORADP years.

from django.db import migrations
from django.utils import timezone


KNOWN_LAST_ISSUES_1964_2002 = {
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
}


def seed_known_latest(apps, schema_editor):
    JoradpIssueLatest = apps.get_model("regulatory", "JoradpIssueLatest")
    verified_at = timezone.now()
    for year, latest in KNOWN_LAST_ISSUES_1964_2002.items():
        JoradpIssueLatest.objects.update_or_create(
            year=year,
            language="all",
            defaults={
                "latest_issue_number": latest,
                "is_complete_year": True,
                "verified_at": verified_at,
            },
        )


def unseed_known_latest(apps, schema_editor):
    JoradpIssueLatest = apps.get_model("regulatory", "JoradpIssueLatest")
    JoradpIssueLatest.objects.filter(
        language="all",
        year__in=KNOWN_LAST_ISSUES_1964_2002.keys(),
        is_complete_year=True,
    ).update(
        latest_issue_number=None,
        is_complete_year=False,
        verified_at=None,
    )


class Migration(migrations.Migration):

    dependencies = [
        ("regulatory", "0010_alter_scraperrun_result"),
    ]

    operations = [
        migrations.RunPython(seed_known_latest, unseed_known_latest),
    ]
