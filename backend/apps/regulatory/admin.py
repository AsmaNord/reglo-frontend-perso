from django.contrib import admin
from .models import (
    CompanyLegalTextMatch,
    Document,
    DocumentVersion,
    LegalTextDomainMatch,
    LegalTextRecord,
    Section,
    Source,
)

admin.site.register(Source)
admin.site.register(Document)
admin.site.register(DocumentVersion)
admin.site.register(Section)
admin.site.register(LegalTextRecord)
admin.site.register(LegalTextDomainMatch)
@admin.register(CompanyLegalTextMatch)
class CompanyLegalTextMatchAdmin(admin.ModelAdmin):
    list_display = (
        "company",
        "legal_text",
        "confidence",
        "review_required",
        "status",
        "created_at",
    )
    list_filter = ("status", "review_required")
    search_fields = ("company__name", "legal_text__title")
