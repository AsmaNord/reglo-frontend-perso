from django.contrib.auth.models import AbstractUser
from django.db import models
from django.utils import timezone
from django.utils.crypto import get_random_string


def generate_invitation_token():
    return get_random_string(48)


class Domain(models.Model):
    name = models.CharField(max_length=255, unique=True)
    description = models.TextField(blank=True)

    def __str__(self):
        return self.name


class Sector(models.Model):
    name = models.CharField(max_length=255, unique=True)
    description = models.TextField(blank=True)
    # On ajoute cette ligne pour lier les domaines réglementaires par défaut
    default_domains = models.ManyToManyField(Domain, related_name="sectors", blank=True)
    default_company_domains = models.ManyToManyField(
        "CompanyDomain", related_name="sectors", blank=True
    )

    def __str__(self):
        return self.name


class Company(models.Model):
    VERIFICATION_STATUS_CHOICES = [
        ("PENDING", "Pending"),
        ("VERIFIED", "Verified"),
        ("REJECTED", "Rejected"),
    ]

    SUBSCRIPTION_STATUS_CHOICES = [
        ("INACTIVE", "Inactive"),
        ("PENDING_PAYMENT", "Pending Payment"),
        ("ACTIVE", "Active"),
        ("SUSPENDED", "Suspended"),
    ]

    name = models.CharField(max_length=255)
    registration_number = models.CharField(max_length=100, unique=True, blank=True)
    sectors = models.ManyToManyField(Sector, related_name="companies", blank=True)
    subscribed_domains = models.ManyToManyField(
        "Domain", related_name="subscribed_companies", blank=True
    )
    company_domains = models.ManyToManyField(
        "CompanyDomain", related_name="companies", blank=True
    )
    verification_status = models.CharField(
        max_length=20, choices=VERIFICATION_STATUS_CHOICES, default="PENDING"
    )
    verification_notes = models.TextField(blank=True)
    verified_at = models.DateTimeField(null=True, blank=True)
    subscription_status = models.CharField(
        max_length=20, choices=SUBSCRIPTION_STATUS_CHOICES, default="INACTIVE"
    )
    subscription_activated_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name

    @staticmethod
    def generate_registration_number():
        today = timezone.now().strftime("%Y%m%d")
        for _ in range(20):
            suffix = get_random_string(4, allowed_chars="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ")
            candidate = f"REGLO-COMP-{today}-{suffix}"
            if not Company.objects.filter(registration_number=candidate).exists():
                return candidate
        suffix = get_random_string(8, allowed_chars="0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ")
        return f"REGLO-COMP-{today}-{suffix}"

    def save(self, *args, **kwargs):
        if not self.registration_number:
            self.registration_number = self.generate_registration_number()
        super().save(*args, **kwargs)

    def activate_subscription(self):
        self.subscription_status = "ACTIVE"
        self.subscription_activated_at = timezone.now()
        self.save(update_fields=["subscription_status", "subscription_activated_at"])


class User(AbstractUser):
    ROLE_CHOICES = [
        ("ADMIN", "Admin"),
        ("MANAGER", "Manager"),
        ("ANALYSTE", "Analyste"),
        ("LECTEUR", "Lecteur"),
    ]

    email = models.EmailField(unique=True)
    company = models.ForeignKey(
        Company, on_delete=models.CASCADE, null=True, blank=True, related_name="users"
    )

    role = models.CharField(max_length=50, choices=ROLE_CHOICES, blank=True)
    # --- Code de ton binôme (Scraper/Domaines) ---
    assigned_domains = models.ManyToManyField(
        Domain, related_name="assigned_users", blank=True
    )
    assigned_company_domains = models.ManyToManyField(
        "CompanyDomain", related_name="assigned_users", blank=True
    )

    # --- Ton code à toi (Login Mobile & Validation) ---
    is_pending = models.BooleanField(default=False)
    domain_update_required = models.BooleanField(default=False)
    domain_request_status = models.CharField(
        max_length=20,
        choices=[
            ("NONE", "Aucune demande"),
            ("PENDING", "En attente"),
            ("REFUSED", "Refusée"),
        ],
        default="NONE",
    )
    domain_request_attempts = models.PositiveSmallIntegerField(default=0)
    USERNAME_FIELD = 'email'
    REQUIRED_FIELDS = ['username']

    def __str__(self):
        company_name = self.company.name if self.company else "No Company"
        # On garde ton choix d'afficher l'email
        return f"{self.email} ({company_name})"


# --- ATTENTION : Garde bien ces classes qui suivent juste après ---

class CompanyInvitation(models.Model):
    STATUS_CHOICES = [
        ("PENDING", "Pending"),
        ("ACCEPTED", "Accepted"),
        ("CANCELLED", "Cancelled"),
    ]

    company = models.ForeignKey(
        Company, on_delete=models.CASCADE, related_name="invitations"
    )
    email = models.EmailField()
    full_name = models.CharField(max_length=255, blank=True)
    role = models.CharField(max_length=50, choices=User.ROLE_CHOICES)
    domains = models.ManyToManyField(Domain, related_name="invitations", blank=True)
    company_domains = models.ManyToManyField(
        "CompanyDomain", related_name="invitations", blank=True
    )
    invited_by = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="sent_invitations"
    )
    invited_user = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="accepted_invitations",
    )
    token = models.CharField(
        max_length=64,
        unique=True,
        default=generate_invitation_token,
        editable=False,
    )
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default="PENDING")
    invited_at = models.DateTimeField(auto_now_add=True)
    accepted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["company", "email", "status"],
                condition=models.Q(status="PENDING"),
                name="unique_pending_invitation_per_company_email",
            )
        ]

    def __str__(self):
        return f"{self.email} - {self.company.name}"


class CompanyDomain(models.Model):
    key = models.CharField(max_length=100, unique=True)
    label = models.CharField(max_length=255, unique=True)
    description = models.TextField(blank=True)
    aliases = models.JSONField(default=list, blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["label"]

    def __str__(self):
        return self.label


class AdminActivityLog(models.Model):
    ACTIVITY_TYPES = [
        ("USER_VALIDATED", "Utilisateur valide"),
        ("COMPANY_ADDED", "Entreprise ajoutee"),
        ("SCRAPER_LAUNCHED", "Scraper lance"),
        ("IMPORT_COMPLETED", "Import termine"),
        ("IMPORT_FAILED", "Import echoue"),
        ("COMPANY_MODIFIED", "Entreprise modifiee"),
        ("USER_MODIFIED", "Utilisateur modifie"),
    ]

    actor = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="admin_activity_logs",
    )
    activity_type = models.CharField(max_length=40, choices=ACTIVITY_TYPES)
    title = models.CharField(max_length=255)
    metadata = models.JSONField(default=dict, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(fields=["activity_type"], name="core_admin_activity_type_idx"),
            models.Index(fields=["created_at"], name="core_admin_created_idx"),
        ]

    def __str__(self):
        return self.title
