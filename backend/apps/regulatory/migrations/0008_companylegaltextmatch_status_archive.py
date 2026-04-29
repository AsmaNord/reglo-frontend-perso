from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ("regulatory", "0007_companylegaltextmatch_legaltextdomainmatch_and_more"),
    ]

    operations = [
        migrations.AddField(
            model_name="companylegaltextmatch",
            name="archived_at",
            field=models.DateTimeField(blank=True, null=True),
        ),
        migrations.AddField(
            model_name="companylegaltextmatch",
            name="status",
            field=models.CharField(
                choices=[
                    ("NEW", "New"),
                    ("READ", "Read"),
                    ("ARCHIVED", "Archived"),
                ],
                default="NEW",
                max_length=20,
            ),
        ),
        migrations.AddIndex(
            model_name="companylegaltextmatch",
            index=models.Index(fields=["status"], name="regulatory__status_6c823e_idx"),
        ),
    ]
