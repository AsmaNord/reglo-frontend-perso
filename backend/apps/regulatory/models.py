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


class JoradpIssueLatest(models.Model):
    year = models.IntegerField()
    language = models.CharField(max_length=10, default="all")
    latest_issue_number = models.IntegerField(null=True, blank=True)
    is_complete_year = models.BooleanField(default=False)
    verified_at = models.DateTimeField(null=True, blank=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = [("year", "language")]
        indexes = [
            models.Index(fields=["year", "language"]),
            models.Index(fields=["is_complete_year"]),
        ]

    def __str__(self):
        latest = self.latest_issue_number if self.latest_issue_number is not None else "?"
        return f"JORADP {self.year}: {latest}"


class ScraperRun(models.Model):
    STATUS_CHOICES = [
        ("success", "Success"),
        ("failed", "Failed"),
        ("partial", "Partial"),
        ("unknown", "Unknown"),
    ]
    RESULT_CHOICES = [
        ("downloaded", "Downloaded"),
        ("already_exists", "Already exists"),
        ("missing", "Missing"),
        ("unknown", "Unknown"),
        ("failed", "Failed"),
        ("ssl_error", "SSL error"),
        ("timeout", "Timeout"),
        ("network_error", "Network error"),
        ("server_error", "Server error"),
    ]

    year = models.IntegerField()
    language = models.CharField(max_length=10)
    issue_number = models.IntegerField(null=True, blank=True)
    ocr_mode = models.CharField(max_length=20, default="auto")
    mode = models.CharField(max_length=20, default="manual")
    started_at = models.DateTimeField(auto_now_add=True)
    finished_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="unknown")
    result = models.CharField(max_length=20, choices=RESULT_CHOICES, default="unknown")
    document = models.ForeignKey(
        Document,
        on_delete=models.SET_NULL,
        related_name="scraper_runs",
        null=True,
        blank=True,
    )
    document_version = models.ForeignKey(
        DocumentVersion,
        on_delete=models.SET_NULL,
        related_name="scraper_runs",
        null=True,
        blank=True,
    )
    parsed_record_count = models.IntegerField(null=True, blank=True)
    discovered_latest_issue_number = models.IntegerField(null=True, blank=True)
    error_message = models.TextField(blank=True)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["-started_at"]
        indexes = [
            models.Index(fields=["year", "language", "issue_number"]),
            models.Index(fields=["status"]),
            models.Index(fields=["started_at"]),
        ]

    @property
    def issue_code(self) -> str:
        prefix = "F" if self.language == "fr" else "A"
        if self.issue_number is None:
            return f"{prefix}{self.year}latest"
        return f"{prefix}{self.year}{self.issue_number:03d}"

    @property
    def display_state(self) -> str:
        if self.result == "downloaded" and self.status == "success":
            return "imported"
        if self.result == "downloaded" and (
            self.status == "partial" or self.error_message
        ):
            if "parse" in (self.error_message or "").lower():
                return "downloaded but parse_error"
            return "downloaded but warning"
        if self.result == "already_exists":
            return self.result.replace("_", " ")
        if self.result in {"missing", "unknown", "ssl_error"}:
            return self.result
        if self.result in {"timeout", "network_error", "server_error"}:
            return self.result
        if self.status == "partial":
            return "parse_error"
        return self.status or "unknown"

    @property
    def display_title(self) -> str:
        if self.display_state == "imported":
            count = self.parsed_record_count or 0
            return f"{self.issue_code} — imported — {count} records"
        return f"{self.issue_code} — {self.display_state}"

    def __str__(self):
        return self.display_title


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
