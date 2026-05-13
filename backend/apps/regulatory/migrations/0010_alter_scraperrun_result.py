# Generated manually for scraper run network result statuses.

from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("regulatory", "0009_joradpissuelatest_scraperrun"),
    ]

    operations = [
        migrations.AlterField(
            model_name="scraperrun",
            name="result",
            field=models.CharField(
                choices=[
                    ("downloaded", "Downloaded"),
                    ("already_exists", "Already exists"),
                    ("missing", "Missing"),
                    ("unknown", "Unknown"),
                    ("failed", "Failed"),
                    ("ssl_error", "SSL error"),
                    ("timeout", "Timeout"),
                    ("network_error", "Network error"),
                    ("server_error", "Server error"),
                ],
                default="unknown",
                max_length=20,
            ),
        ),
    ]
