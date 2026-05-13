from django.contrib import admin
from .models import (
    AdminActivityLog,
    User,
    Company,
    Sector,
    Domain,
    CompanyInvitation,
    CompanyDomain,
)


# On crée une classe de configuration spéciale pour Sector
class SectorAdmin(admin.ModelAdmin):
    # Cette ligne active l'interface avec les deux colonnes et les flèches
    filter_horizontal = ("default_domains", "default_company_domains")


class CompanyAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "registration_number",
        "verification_status",
        "subscription_status",
        "created_at",
    )
    search_fields = ("name", "registration_number")
    filter_horizontal = ("sectors", "subscribed_domains", "company_domains")

    def save_model(self, request, obj, form, change):
        previous_status = None
        if obj.pk:
            previous_status = (
                Company.objects.filter(pk=obj.pk)
                .values_list("verification_status", flat=True)
                .first()
            )

        super().save_model(request, obj, form, change)

        if obj.verification_status == "VERIFIED" and previous_status != "VERIFIED":
            obj.users.filter(role="MANAGER", is_active=False).update(is_active=True)


class CompanyDomainAdmin(admin.ModelAdmin):
    list_display = ("label", "key", "is_active")
    search_fields = ("label", "key")
    list_filter = ("is_active",)


class DomainAdmin(admin.ModelAdmin):
    list_display = ("name", "description")
    search_fields = ("name",)


# On enregistre Sector avec sa nouvelle configuration
admin.site.register(Sector, SectorAdmin)

admin.site.register(User)
admin.site.register(Company, CompanyAdmin)
admin.site.register(Domain, DomainAdmin)
admin.site.register(CompanyDomain, CompanyDomainAdmin)
admin.site.register(CompanyInvitation)


@admin.register(AdminActivityLog)
class AdminActivityLogAdmin(admin.ModelAdmin):
    list_display = ("activity_type", "title", "actor", "created_at")
    list_filter = ("activity_type",)
    search_fields = ("title", "actor__email")
    readonly_fields = ("created_at",)
