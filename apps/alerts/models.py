from django.db import models
from django.conf import settings
from apps.core.models import Domain
from apps.regulatory.models import DocumentVersion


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
    alert = models.ForeignKey(Alert, on_delete=models.CASCADE, related_name="tasks")
    generation = models.ForeignKey(
        LLMGeneration, on_delete=models.SET_NULL, null=True, blank=True
    )
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="tasks"
    )
    title = models.CharField(max_length=255)
    description = models.TextField()
    due_date = models.DateTimeField(null=True, blank=True)
    status = models.CharField(max_length=50, default="TODO")
    evidence = models.FileField(upload_to="task_evidence/", null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
