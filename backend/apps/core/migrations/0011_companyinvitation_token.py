import apps.core.models
from django.db import migrations, models
from django.utils.crypto import get_random_string


def populate_invitation_tokens(apps, schema_editor):
    CompanyInvitation = apps.get_model("core", "CompanyInvitation")
    for invitation in CompanyInvitation.objects.filter(token__isnull=True):
        token = get_random_string(48)
        while CompanyInvitation.objects.filter(token=token).exists():
            token = get_random_string(48)
        invitation.token = token
        invitation.save(update_fields=["token"])


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0010_alter_companyinvitation_role"),
    ]

    operations = [
        migrations.AddField(
            model_name="companyinvitation",
            name="token",
            field=models.CharField(
                blank=True,
                editable=False,
                max_length=64,
                null=True,
                unique=True,
            ),
        ),
        migrations.RunPython(populate_invitation_tokens, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="companyinvitation",
            name="token",
            field=models.CharField(
                default=apps.core.models.generate_invitation_token,
                editable=False,
                max_length=64,
                unique=True,
            ),
        ),
    ]
