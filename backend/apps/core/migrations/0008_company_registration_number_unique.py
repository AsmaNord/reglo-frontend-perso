from django.db import migrations, models
from django.utils import timezone
from django.utils.crypto import get_random_string


def backfill_registration_numbers(apps, schema_editor):
    Company = apps.get_model("core", "Company")
    used = set(
        Company.objects.exclude(registration_number="")
        .values_list("registration_number", flat=True)
    )
    seen = set()
    today = timezone.now().strftime("%Y%m%d")

    for company in Company.objects.order_by("id"):
        value = company.registration_number
        if value and value not in seen:
            seen.add(value)
            continue

        for _ in range(20):
            suffix = get_random_string(4, allowed_chars="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ")
            candidate = f"REGLO-COMP-{today}-{suffix}"
            if candidate not in used and candidate not in seen:
                break
        else:
            suffix = get_random_string(8, allowed_chars="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ")
            candidate = f"REGLO-COMP-{today}-{suffix}"

        company.registration_number = candidate
        company.save(update_fields=["registration_number"])
        used.add(candidate)
        seen.add(candidate)


class Migration(migrations.Migration):

    dependencies = [
        ("core", "0007_merge_0004_user_is_pending_0006_alter_company_sectors"),
    ]

    operations = [
        migrations.RunPython(backfill_registration_numbers, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="company",
            name="registration_number",
            field=models.CharField(blank=True, max_length=100, unique=True),
        ),
    ]
