from django.db import models
from django.conf import settings
from apps.core.models import Company, Domain
from apps.regulatory.models import (
    CompanyLegalTextMatch,
    DocumentVersion,
    LegalTextRecord,
)


class ClassificationRule(models.Model):
    name = models.CharField(max_length=255)
    domain = models.ForeignKey(Domain, on_delete=models.CASCADE, related_name="rules")
    rule_type = models.CharField(max_length=50, default="keyword")  # keyword, regex
    configuration = models.JSONField()  # Store keywords or regex patterns
    priority = models.IntegerField(default=0)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.domain.name})"


class Alert(models.Model):
    STATUS_CHOICES = [
        ("NEW", "New"),
        ("ACKNOWLEDGED", "Acknowledged"),
        ("IN_PROGRESS", "In Progress"),
        ("RESOLVED", "Resolved"),
        ("IGNORED", "Ignored"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="alerts"
    )

    version = models.ForeignKey(
        DocumentVersion, on_delete=models.CASCADE, related_name="alerts"
    )
    rule = models.ForeignKey(
        ClassificationRule, on_delete=models.SET_NULL, null=True, blank=True
    )
    alert_type = models.CharField(max_length=50)  # NEW, UPDATED, RELEVANT
    severity = models.CharField(max_length=20, default="MEDIUM")  # LOW, MEDIUM, HIGH
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="NEW")
    content_excerpt = models.TextField(blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Alert {self.id} - {self.version.document.title[:30]}"


class LLMGeneration(models.Model):
    alert = models.ForeignKey(
        Alert, on_delete=models.CASCADE, related_name="generations"
    )
    model_name = models.CharField(max_length=100)
    prompt_template = models.TextField()
    generated_summary = models.TextField()
    suggested_tasks = models.JSONField(null=True, blank=True)
    accepted_by_user = models.BooleanField(default=False)
    generation_time = models.FloatField()  # in seconds
    created_at = models.DateTimeField(auto_now_add=True)


class Task(models.Model):
    STATUS_CHOICES = [
        ("pending", "Pending"),
        ("in_progress", "In Progress"),
        ("completed", "Completed"),
        ("validated", "Validated"),
        ("rejected", "Rejected"),
    ]

    alert = models.ForeignKey(
        Alert, on_delete=models.CASCADE, related_name="tasks", null=True, blank=True
    )
    company = models.ForeignKey(
        Company, on_delete=models.CASCADE, related_name="tasks", null=True, blank=True
    )
    legal_text = models.ForeignKey(
        LegalTextRecord,
        on_delete=models.CASCADE,
        related_name="tasks",
        null=True,
        blank=True,
    )
    company_match = models.ForeignKey(
        CompanyLegalTextMatch,
        on_delete=models.SET_NULL,
        related_name="tasks",
        null=True,
        blank=True,
    )
    generation = models.ForeignKey(
        LLMGeneration, on_delete=models.SET_NULL, null=True, blank=True
    )
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="tasks"
    )
    title = models.CharField(max_length=255)
    description = models.TextField()
    due_date = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default="pending")
    report = models.TextField(blank=True)
    manager_feedback = models.TextField(blank=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_tasks",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    evidence = models.FileField(upload_to="task_evidence/", null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    section = models.ForeignKey(
        "regulatory.Section",
        on_delete=models.CASCADE,
        related_name="tasks",
        null=True,
        blank=True,
    )


class Notification(models.Model):
    TYPES = [
        ("ASSIGNMENT", "Nouvelle Mission"),
        ("REJECTION", "Correction Requise"),
        ("URGENT", "Priorité Haute"),
        ("SUBMISSION", "Rapport à Valider"),
        ("REMINDER", "Échéance"),
        ("STATS", "Statistiques"),
        ("NEW_JOURNAL", "Nouveau Journal Officiel"),
        ("IMPORT_WARNING", "Avertissement d'import"),
        ("IMPORT_SUCCESS", "Import réussi"),
        ("SYSTEM_ALERT", "Alerte système"),
        ("DOMAIN_REQUEST", "Demande de domaines"),
        ("DOMAIN_REQUEST_APPROVED", "Demande de domaines acceptée"),
        ("DOMAIN_REQUEST_REFUSED", "Demande de domaines refusée"),
    ]

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications"
    )
    company = models.ForeignKey(
        Company,
        on_delete=models.CASCADE,
        related_name="notifications",
        null=True,
        blank=True,
    )
    title = models.CharField(max_length=255, blank=True)
    notification_type = models.CharField(max_length=40, choices=TYPES)
    message = models.TextField()

    metadata = models.JSONField(default=dict, blank=True)

    # Lien vers la Task pour permettre de cliquer et d'ouvrir la modale en Frontend
    task = models.ForeignKey(
        "Task",
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="notifications",
    )

    is_read = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.notification_type} pour {self.user.email} - {self.is_read}"
