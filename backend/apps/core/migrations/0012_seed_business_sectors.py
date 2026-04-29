from django.db import migrations

from apps.core.business_sectors import (
    BUSINESS_COMPANY_DOMAINS,
    BUSINESS_SECTOR_DEFAULTS,
)


def seed_business_sectors(apps, schema_editor):
    CompanyDomain = apps.get_model("core", "CompanyDomain")
    Sector = apps.get_model("core", "Sector")

    company_domains = {}
    for key, values in BUSINESS_COMPANY_DOMAINS.items():
        defaults = {
            "label": values["label"],
            "description": values["description"],
            "aliases": values["aliases"],
            "is_active": True,
        }
        company_domain = CompanyDomain.objects.filter(key=key).first()
        if company_domain is None:
            company_domain = CompanyDomain.objects.filter(label=values["label"]).first()
        if company_domain is None:
            company_domain = CompanyDomain.objects.create(key=key, **defaults)
        else:
            company_domain.key = key
            for field, value in defaults.items():
                setattr(company_domain, field, value)
            company_domain.save(
                update_fields=["key", "label", "description", "aliases", "is_active"]
            )
        company_domains[key] = company_domain

    for sector_name, domain_keys in BUSINESS_SECTOR_DEFAULTS.items():
        sector, _ = Sector.objects.update_or_create(
            name=sector_name,
            defaults={
                "description": "Secteur métier REGLO utilisé pour l'onboarding entreprise."
            },
        )
        sector.default_company_domains.set(
            [company_domains[key] for key in domain_keys]
        )


class Migration(migrations.Migration):
    dependencies = [
        ("core", "0011_companyinvitation_token"),
    ]

    operations = [
        migrations.RunPython(seed_business_sectors, migrations.RunPython.noop),
    ]
