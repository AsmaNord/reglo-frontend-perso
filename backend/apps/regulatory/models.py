from django.db import models
from apps.core.models import Company, CompanyDomain, Domain


class Source(models.Model):
    name = models.CharField(max_length=100)  # e.g., JORADP
    base_url = models.URLField()
    source_type = models.CharField(max_length=50)  # HTML, RSS, API
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class Document(models.Model):
    source = models.ForeignKey(
        Source, on_delete=models.CASCADE, related_name="documents"
    )
    title = models.TextField()
    url = models.URLField(unique=True)
    publication_date = models.DateField()
    content_type = models.CharField(max_length=50)  # PDF, HTML
    journal_year = models.IntegerField(null=True, blank=True)
    journal_number = models.IntegerField(null=True, blank=True)

    # Many-to-Many with Domain via the intermediate table
    domains = models.ManyToManyField(Domain, related_name="documents")

    def __str__(self):
        return f"{self.title[:50]}..."


class DocumentVersion(models.Model):
    document = models.ForeignKey(
        Document, on_delete=models.CASCADE, related_name="versions"
    )
    version_hash = models.CharField(max_length=64)  # For change detection
    extracted_text = models.TextField()
    extraction_method = models.CharField(max_length=50)  # OCR, Text-Mining
    pdf_path = models.CharField(max_length=255, null=True, blank=True)
    language = models.CharField(max_length=10)  # fr, ar
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Version of {self.document.id} - {self.created_at}"


class Section(models.Model):
    version = models.ForeignKey(
        DocumentVersion, on_delete=models.CASCADE, related_name="sections"
    )
    title = models.CharField(max_length=255, null=True, blank=True)
    content = models.TextField()
    section_hash = models.CharField(max_length=64)
    order = models.IntegerField()

    class Meta:
        ordering = ["order"]

    def __str__(self):
        return f"Section {self.order} - {self.version.id}"


class LegalTextRecord(models.Model):
    document_version = models.ForeignKey(
        DocumentVersion, on_delete=models.CASCADE, related_name="legal_records"
    )

    source = models.CharField(max_length=50, default="JORADP")
    language = models.CharField(max_length=5, default="fr")

    issue_year = models.IntegerField(null=True, blank=True)

    journal_number = models.CharField(max_length=10, null=True, blank=True)
    publication_date = models.CharField(max_length=100, null=True, blank=True)

    sector = models.CharField(max_length=255, null=True, blank=True)
    sector_key = models.CharField(max_length=100, null=True, blank=True)
    institution = models.CharField(max_length=255, null=True, blank=True)
    institution_key = models.CharField(max_length=100, null=True, blank=True)

    nature = models.CharField(max_length=100, null=True, blank=True)
    nature_key = models.CharField(max_length=100, null=True, blank=True)
    text_reference = models.CharField(max_length=255, null=True, blank=True)
    text_date = models.CharField(max_length=150, null=True, blank=True)

    title = models.TextField(null=True, blank=True)
    normalized_title = models.TextField(null=True, blank=True)

    page_start = models.IntegerField(null=True, blank=True)
    page_end = models.IntegerField(null=True, blank=True)

    raw_text = models.TextField()

    keywords = models.JSONField(default=list, blank=True)
    metadata_confidence = models.FloatField(default=0.0)
    review_required = models.BooleanField(default=False)
    review_flags = models.JSONField(default=list, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        indexes = [
            models.Index(fields=["sector"]),
            models.Index(fields=["sector_key"]),
            models.Index(fields=["institution"]),
            models.Index(fields=["institution_key"]),
            models.Index(fields=["nature"]),
            models.Index(fields=["nature_key"]),
            models.Index(fields=["review_required"]),
        ]

    @property
    def institution_or_ministry(self):
        return self.institution

    @property
    def institution_or_ministry_key(self):
        return self.institution_key


class LegalTextDomainMatch(models.Model):
    legal_text = models.ForeignKey(
        LegalTextRecord, on_delete=models.CASCADE, related_name="domain_matches"
    )
    company_domain = models.ForeignKey(
        CompanyDomain, on_delete=models.CASCADE, related_name="legal_text_matches"
    )
    confidence = models.FloatField(default=0.0)
    reason_codes = models.JSONField(default=list, blank=True)
    reason_detail = models.TextField(blank=True)
    is_primary = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [("legal_text", "company_domain")]
        indexes = [
            models.Index(fields=["company_domain"]),
            models.Index(fields=["confidence"]),
        ]


class CompanyLegalTextMatch(models.Model):
    STATUS_CHOICES = [
        ("NEW", "New"),
        ("READ", "Read"),
        ("ARCHIVED", "Archived"),
    ]

    company = models.ForeignKey(
        Company, on_delete=models.CASCADE, related_name="legal_text_matches"
    )
    legal_text = models.ForeignKey(
        LegalTextRecord, on_delete=models.CASCADE, related_name="company_matches"
    )
    confidence = models.FloatField(default=0.0)
    matched_domain_keys = models.JSONField(default=list, blank=True)
    reason_codes = models.JSONField(default=list, blank=True)
    review_required = models.BooleanField(default=False)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="NEW")
    archived_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = [("company", "legal_text")]
        indexes = [
            models.Index(fields=["company"]),
            models.Index(fields=["legal_text"]),
            models.Index(fields=["review_required"]),
            models.Index(fields=["status"]),
        ]
