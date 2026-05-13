from django.contrib import admin
from .models import (
    CompanyLegalTextMatch,
    Document,
    DocumentVersion,
    JoradpIssueLatest,
    LegalTextDomainMatch,
    LegalTextRecord,
    ScraperRun,
    Section,
    Source,
)

admin.site.register(Source)
admin.site.register(Document)
admin.site.register(DocumentVersion)
admin.site.register(Section)
admin.site.register(LegalTextRecord)
admin.site.register(LegalTextDomainMatch)


@admin.register(JoradpIssueLatest)
class JoradpIssueLatestAdmin(admin.ModelAdmin):
    list_display = (
        "year",
        "language",
        "latest_issue_number",
        "is_complete_year",
        "verified_at",
        "updated_at",
    )
    list_filter = ("language", "is_complete_year")
    search_fields = ("year", "latest_issue_number")
    ordering = ("-year", "language")


@admin.register(ScraperRun)
class ScraperRunAdmin(admin.ModelAdmin):
    list_display = (
        "display_title",
        "status",
        "result",
        "year",
        "language",
        "issue_number",
        "parsed_record_count",
        "started_at",
        "finished_at",
    )
    list_filter = ("status", "result", "language", "year")
    search_fields = ("issue_number", "error_message")
    readonly_fields = ("display_title", "started_at", "finished_at")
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
