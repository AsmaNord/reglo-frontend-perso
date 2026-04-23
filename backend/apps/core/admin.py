from django.contrib import admin
from .models import User, Company, Sector, Domain, CompanyInvitation, CompanyDomain


# On crée une classe de configuration spéciale pour Sector
class SectorAdmin(admin.ModelAdmin):
    # Cette ligne active l'interface avec les deux colonnes et les flèches
    filter_horizontal = ("default_domains", "default_company_domains")


# On enregistre Sector avec sa nouvelle configuration
admin.site.register(Sector, SectorAdmin)

admin.site.register(User)
admin.site.register(Company)
admin.site.register(Domain)
admin.site.register(CompanyDomain)
admin.site.register(CompanyInvitation)
