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
admin.site.register(CompanyLegalTextMatch)
