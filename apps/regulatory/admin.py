from django.contrib import admin
from .models import Source, Document, DocumentVersion, Section

admin.site.register(Source)
admin.site.register(Document)
admin.site.register(DocumentVersion)
admin.site.register(Section)
