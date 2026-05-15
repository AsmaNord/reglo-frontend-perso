from django.utils import timezone
from django.conf import settings
from django.core.mail import send_mail
from rest_framework import serializers
from django.contrib.auth.tokens import default_token_generator
from django.utils.http import urlsafe_base64_decode
from django.utils.encoding import force_str

from .models import (
    AdminActivityLog,
    Company,
    CompanyDomain,
    CompanyInvitation,
    Domain,
    Sector,
    User,
)
from .user_access import user_status_label


def company_license_limit():
    return getattr(settings, "FREE_LICENSE_MAX_COMPANY_USERS", 3)


def company_license_slot_count(company):
    active_users = company.users.filter(is_active=True).count()
    active_emails = company.users.filter(is_active=True).values_list("email", flat=True)
    pending_invitations = (
        company.invitations.filter(status="PENDING")
        .exclude(email__in=active_emails)
        .count()
    )
    return active_users + pending_invitations


def company_license_payload(company):
    limit = company_license_limit()
    used = company_license_slot_count(company)
    return {
        "name": "Licence Gratuite",
        "limit": limit,
        "used": used,
        "remaining": max(limit - used, 0),
        "is_limit_reached": used >= limit,
    }


def invitation_accept_url(invitation):
    frontend_url = getattr(settings, "FRONTEND_URL", "http://localhost:5173").rstrip(
        "/"
    )
    return f"{frontend_url}/accept-invitation/{invitation.token}"


def send_invitation_email(invitation):
    accept_url = invitation_accept_url(invitation)
    company_name = invitation.company.name
    subject = f"Invitation REGLO - {company_name}"
    message = (
        f"Vous avez ete invite a rejoindre l'espace REGLO de {company_name}.\n\n"
        f"Acceptez l'invitation ici : {accept_url}\n\n"
        "Ce lien est personnel et ne fonctionne qu'une seule fois."
    )
    send_mail(
        subject,
        message,
        getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@reglo.local"),
        [invitation.email],
        fail_silently=False,
    )


# --- SERIALIZERS DE BASE ---


class DomainSerializer(serializers.ModelSerializer):
    class Meta:
        model = Domain
        fields = ["id", "name", "description"]


class CompanyDomainSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanyDomain
        fields = ["id", "key", "label", "description", "aliases", "is_active"]


class SectorSerializer(serializers.ModelSerializer):
    # Version enrichie (Binôme) avec les domaines par défaut
    default_domains = DomainSerializer(many=True, read_only=True)
    default_company_domains = CompanyDomainSerializer(many=True, read_only=True)

    class Meta:
        model = Sector
        fields = [
            "id",
            "name",
            "description",
            "default_domains",
            "default_company_domains",
        ]


class CompanySerializer(serializers.ModelSerializer):
    sectors = SectorSerializer(many=True, read_only=True)
    subscribed_domains = DomainSerializer(many=True, read_only=True)
    company_domains = CompanyDomainSerializer(many=True, read_only=True)

    class Meta:
        model = Company
        fields = [
            "id",
            "name",
            "registration_number",
            "verification_status",
            "verification_notes",
            "verified_at",
            "subscription_status",
            "subscription_activated_at",
            "sectors",
            "subscribed_domains",
            "company_domains",
            "created_at",
        ]


class UserSerializer(serializers.ModelSerializer):
    company = CompanySerializer(read_only=True)
    assigned_domains = DomainSerializer(many=True, read_only=True)
    assigned_company_domains = CompanyDomainSerializer(many=True, read_only=True)
    company_name = serializers.CharField(source="company.name", read_only=True)

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "first_name",
            "last_name",
            "email",
            "company",
            "company_name",
            "role",
            "assigned_domains",
            "assigned_company_domains",
            "is_active",
            "is_pending",  # Ton champ pour la validation a posteriori
        ]


class AdminUserSerializer(serializers.ModelSerializer):
    full_name = serializers.SerializerMethodField()
    company_name = serializers.SerializerMethodField()
    company_id = serializers.PrimaryKeyRelatedField(
        source="company",
        queryset=Company.objects.all(),
        allow_null=True,
        required=False,
    )
    assigned_domain_ids = serializers.PrimaryKeyRelatedField(
        source="assigned_domains",
        queryset=Domain.objects.all(),
        many=True,
        required=False,
    )
    assigned_company_domain_ids = serializers.PrimaryKeyRelatedField(
        source="assigned_company_domains",
        queryset=CompanyDomain.objects.filter(is_active=True),
        many=True,
        required=False,
    )
    assigned_domains = DomainSerializer(many=True, read_only=True)
    assigned_company_domains = CompanyDomainSerializer(many=True, read_only=True)
    status = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "first_name",
            "last_name",
            "full_name",
            "email",
            "role",
            "company_id",
            "company_name",
            "status",
            "is_active",
            "is_pending",
            "assigned_domains",
            "assigned_domain_ids",
            "assigned_company_domains",
            "assigned_company_domain_ids",
            "date_joined",
            "last_login",
            "domain_update_required",
        ]
        read_only_fields = ["id", "username", "email", "date_joined", "last_login"]

    def get_full_name(self, obj):
        return obj.get_full_name() or obj.email

    def get_company_name(self, obj):
        if obj.role == "ADMIN":
            return "Reglo Team"
        return obj.company.name if obj.company else ""

    def get_status(self, obj):
        return user_status_label(obj)

    def validate_role(self, value):
        if value not in {"ADMIN", "MANAGER", "LECTEUR", "ANALYSTE"}:
            raise serializers.ValidationError("Rôle non autorisé.")
        return value

    def update(self, instance, validated_data):
        assigned_domains = validated_data.pop("assigned_domains", None)
        assigned_company_domains = validated_data.pop("assigned_company_domains", None)
        validated_data.pop("email", None)
        if validated_data.get("role", instance.role) == "ADMIN":
            validated_data["company"] = None

        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()

        if assigned_domains is not None:
            instance.assigned_domains.set(assigned_domains)
        if instance.role == "LECTEUR":
            instance.assigned_company_domains.clear()
            instance.domain_update_required = False
            instance.save(update_fields=["domain_update_required"])
        elif assigned_company_domains is not None:
            instance.assigned_company_domains.set(assigned_company_domains)
            instance.domain_update_required = False
            instance.save(update_fields=["domain_update_required"])
        elif instance.role == "ANALYSTE" and not instance.assigned_company_domains.exists() and instance.company_id:
            instance.assigned_company_domains.set(
                instance.company.company_domains.filter(is_active=True)
            )
            instance.domain_update_required = False
            instance.save(update_fields=["domain_update_required"])
        return instance


class AdminCompanySerializer(serializers.ModelSerializer):
    sectors = SectorSerializer(many=True, read_only=True)
    sector_ids = serializers.PrimaryKeyRelatedField(
        source="sectors",
        queryset=Sector.objects.all(),
        many=True,
        required=False,
    )
    subscribed_domains = DomainSerializer(many=True, read_only=True)
    subscribed_domain_ids = serializers.PrimaryKeyRelatedField(
        source="subscribed_domains",
        queryset=Domain.objects.all(),
        many=True,
        required=False,
    )
    company_domains = CompanyDomainSerializer(many=True, read_only=True)
    company_domain_ids = serializers.PrimaryKeyRelatedField(
        source="company_domains",
        queryset=CompanyDomain.objects.filter(is_active=True),
        many=True,
        required=False,
    )
    manager = serializers.SerializerMethodField()
    manager_id = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(role="MANAGER"),
        required=False,
        allow_null=True,
        write_only=True,
    )
    active_collaborator_count = serializers.SerializerMethodField()
    payment_plan = serializers.SerializerMethodField()
    users = serializers.SerializerMethodField()

    class Meta:
        model = Company
        fields = [
            "id",
            "name",
            "registration_number",
            "verification_status",
            "verification_notes",
            "verified_at",
            "subscription_status",
            "subscription_activated_at",
            "sectors",
            "sector_ids",
            "subscribed_domains",
            "subscribed_domain_ids",
            "company_domains",
            "company_domain_ids",
            "manager",
            "manager_id",
            "users",
            "active_collaborator_count",
            "payment_plan",
            "created_at",
        ]
        read_only_fields = ["id", "verified_at", "subscription_activated_at", "created_at"]
        extra_kwargs = {"registration_number": {"required": False, "allow_blank": True}}

    def get_manager(self, obj):
        manager = obj.users.filter(role="MANAGER").order_by("id").first()
        if not manager:
            return None
        family_initial = (manager.last_name[:1] or manager.email[:1]).upper()
        display_name = manager.first_name or manager.email.split("@")[0]
        return {
            "id": manager.id,
            "name": f"{display_name} {family_initial}.",
            "email": manager.email,
        }

    def get_active_collaborator_count(self, obj):
        return obj.users.filter(is_active=True).exclude(role__in=["ADMIN", "MANAGER"]).count()

    def get_payment_plan(self, obj):
        return {
            "ACTIVE": "Plan actif",
            "PENDING_PAYMENT": "Paiement en attente",
            "SUSPENDED": "Plan suspendu",
            "INACTIVE": "Aucun plan actif",
        }.get(obj.subscription_status, "Statut de paiement inconnu")

    def get_users(self, obj):
        return [
            {
                "id": user.id,
                "name": user.get_full_name() or user.email,
                "email": user.email,
                "role": user.role,
                "status": user_status_label(user),
            }
            for user in obj.users.order_by("role", "email")
        ]

    def _set_many_to_many(self, instance, m2m_values):
        for field_name, values in m2m_values.items():
            if values is not None:
                getattr(instance, field_name).set(values)

    def create(self, validated_data):
        m2m_values = {
            "sectors": validated_data.pop("sectors", None),
            "subscribed_domains": validated_data.pop("subscribed_domains", None),
            "company_domains": validated_data.pop("company_domains", None),
        }
        manager = validated_data.pop("manager_id", None)
        company = Company.objects.create(**validated_data)
        self._set_many_to_many(company, m2m_values)
        if manager:
            manager.company = company
            manager.role = "MANAGER"
            manager.save(update_fields=["company", "role"])
        return company

    def update(self, instance, validated_data):
        m2m_values = {
            "sectors": validated_data.pop("sectors", None),
            "subscribed_domains": validated_data.pop("subscribed_domains", None),
            "company_domains": validated_data.pop("company_domains", None),
        }
        manager = validated_data.pop("manager_id", serializers.empty)
        for attr, value in validated_data.items():
            setattr(instance, attr, value)
        instance.save()
        self._set_many_to_many(instance, m2m_values)
        if manager is not serializers.empty and manager:
            manager.company = instance
            manager.role = "MANAGER"
            manager.save(update_fields=["company", "role"])
        return instance


class AdminActivityLogSerializer(serializers.ModelSerializer):
    actor_email = serializers.CharField(source="actor.email", read_only=True)

    class Meta:
        model = AdminActivityLog
        fields = ["id", "activity_type", "title", "actor_email", "metadata", "created_at"]


# --- LOGIQUE D'INSCRIPTION ET VALIDATION ---


class SignupSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=255, required=False, allow_blank=True)
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    company_name = serializers.CharField(max_length=255)
    registration_number = serializers.CharField(max_length=100, required=False)
    sector_ids = serializers.ListField(
        child=serializers.IntegerField(),
        write_only=True,
        allow_empty=True,
        required=False,
    )
    domain_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, required=False
    )
    company_domain_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, required=False
    )

    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        return value

    def validate(self, attrs):
        if not attrs.get("full_name") and not attrs.get("first_name"):
            raise serializers.ValidationError({"first_name": "Ce champ est obligatoire."})
        return attrs

    def create(self, validated_data):
        sector_ids = validated_data.pop("sector_ids", [])
        domain_ids = validated_data.pop("domain_ids", [])
        company_domain_ids = validated_data.pop("company_domain_ids", [])
        full_name = validated_data.pop("full_name", "").strip()
        first_name = validated_data.pop("first_name", "").strip()
        last_name = validated_data.pop("last_name", "").strip()
        if full_name and not first_name:
            parts = full_name.split(" ", 1)
            first_name = parts[0]
            last_name = parts[1] if len(parts) > 1 else last_name

        company = Company.objects.create(
            name=validated_data["company_name"],
            registration_number=validated_data.get("registration_number", ""),
            verification_status="PENDING",
            subscription_status="INACTIVE",
        )

        chosen_sectors = list(Sector.objects.filter(id__in=sector_ids))
        company.sectors.add(*chosen_sectors)

        # Logique d'auto-assignation des domaines basée sur les secteurs
        selected_domains = list(Domain.objects.filter(id__in=domain_ids))
        if not selected_domains:
            auto_domains = []
            for sector in chosen_sectors:
                auto_domains.extend(sector.default_domains.all())
            selected_domains = list(
                {domain.id: domain for domain in auto_domains}.values()
            )
        if selected_domains:
            company.subscribed_domains.add(*selected_domains)

        selected_company_domains = list(
            CompanyDomain.objects.filter(id__in=company_domain_ids, is_active=True)
        )
        if not selected_company_domains:
            auto_company_domains = []
            for sector in chosen_sectors:
                auto_company_domains.extend(sector.default_company_domains.all())
            selected_company_domains = list(
                {cd.id: cd for cd in auto_company_domains}.values()
            )
        if selected_company_domains:
            company.company_domains.add(*selected_company_domains)

        user = User.objects.create_user(
            username=validated_data["email"],
            email=validated_data["email"],
            password=validated_data["password"],
            first_name=first_name,
            last_name=last_name,
            company=company,
            role="MANAGER",
            is_active=False,  # En attente de validation admin
            is_pending=True,
        )
        if selected_domains:
            user.assigned_domains.add(*selected_domains)
        if selected_company_domains:
            user.assigned_company_domains.add(*selected_company_domains)
        return user


class CompanyVerificationSerializer(serializers.ModelSerializer):
    manager = serializers.SerializerMethodField()

    class Meta:
        model = Company
        fields = [
            "id",
            "name",
            "registration_number",
            "verification_status",
            "verification_notes",
            "verified_at",
            "subscription_status",
            "created_at",
            "manager",
        ]

    def get_manager(self, obj):
        manager = obj.users.filter(role="MANAGER").order_by("id").first()
        return UserSerializer(manager).data if manager else None


class CompanyVerificationDecisionSerializer(serializers.Serializer):
    decision = serializers.ChoiceField(choices=["APPROVE", "REJECT"])
    notes = serializers.CharField(required=False, allow_blank=True)

    def save(self, **kwargs):
        company = self.context["company"]
        decision = self.validated_data["decision"]
        notes = self.validated_data.get("notes", "")
        company.verification_notes = notes
        if decision == "APPROVE":
            company.verification_status = "VERIFIED"
            company.verified_at = timezone.now()
            manager = company.users.filter(role="MANAGER").first()
            if manager:
                manager.is_active = True
                manager.is_pending = False
                manager.save(update_fields=["is_active", "is_pending"])
        else:
            company.verification_status = "REJECTED"
        company.save()
        return company


# --- GESTION DES INVITATIONS ET ÉQUIPES ---


class CompanyInvitationSerializer(serializers.ModelSerializer):
    domain_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, required=False
    )
    domains = DomainSerializer(many=True, read_only=True)
    company_domain_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, required=False
    )
    company_domains = CompanyDomainSerializer(many=True, read_only=True)
    accept_url = serializers.SerializerMethodField()

    class Meta:
        model = CompanyInvitation
        fields = [
            "id",
            "email",
            "full_name",
            "role",
            "status",
            "domains",
            "domain_ids",
            "company_domains",
            "company_domain_ids",
            "accept_url",
            "invited_at",
            "accepted_at",
        ]
        read_only_fields = [
            "id",
            "status",
            "invited_at",
            "accepted_at",
            "domains",
            "company_domains",
            "accept_url",
        ]

    def get_accept_url(self, obj):
        if obj.status != "PENDING":
            return None
        return invitation_accept_url(obj)

    def validate(self, attrs):
        request = self.context["request"]
        if request.user.role != "MANAGER" or not request.user.company:
            raise serializers.ValidationError("Seuls les managers peuvent inviter des utilisateurs.")
        role = attrs.get("role")
        if role not in {"LECTEUR", "ANALYSTE"}:
            raise serializers.ValidationError(
                {"role": "Seuls les rôles LECTEUR et ANALYSTE peuvent être invités."}
            )

        company = request.user.company
        email = attrs.get("email", "").strip().lower()
        attrs["email"] = email
        if User.objects.filter(email__iexact=email).exists():
            raise serializers.ValidationError(
                {"email": "A user with this email already exists."}
            )
        if CompanyInvitation.objects.filter(
            company=company, email__iexact=email, status="PENDING"
        ).exists():
            raise serializers.ValidationError(
                {"email": "A pending invitation already exists for this email."}
            )

        if company_license_slot_count(company) >= company_license_limit():
            raise serializers.ValidationError(
                {
                    "detail": (
                        f"Licence Gratuite limitee a {company_license_limit()} "
                        "utilisateurs actifs ou invitations en attente."
                    )
                }
            )

        company_domain_ids = set(attrs.get("company_domain_ids", []))
        if role == "LECTEUR":
            company_domain_ids = set()
            attrs["company_domain_ids"] = []
        elif role == "ANALYSTE" and "company_domain_ids" not in attrs:
            company_domain_ids = set(company.company_domains.values_list("id", flat=True))
            attrs["company_domain_ids"] = list(company_domain_ids)
        allowed_company_domain_ids = set(
            company.company_domains.values_list("id", flat=True)
        )
        if company_domain_ids - allowed_company_domain_ids:
            raise serializers.ValidationError(
                {"company_domain_ids": "Les domaines assignés doivent appartenir à l'entreprise."}
            )

        domain_ids = set(attrs.get("domain_ids", []))
        allowed_domain_ids = set(
            company.subscribed_domains.values_list("id", flat=True)
        )
        if domain_ids - allowed_domain_ids:
            raise serializers.ValidationError(
                {
                    "domain_ids": "Les domaines assignés doivent appartenir aux domaines souscrits de l'entreprise."
                }
            )
        return attrs

    def create(self, validated_data):
        domain_ids = validated_data.pop("domain_ids", [])
        company_domain_ids = validated_data.pop("company_domain_ids", [])
        invitation = CompanyInvitation.objects.create(
            company=self.context["request"].user.company,
            invited_by=self.context["request"].user,
            status="PENDING",
            **validated_data,
        )
        if domain_ids:
            invitation.domains.set(Domain.objects.filter(id__in=domain_ids))
        if invitation.role == "LECTEUR":
            invitation.company_domains.clear()
        elif company_domain_ids:
            invitation.company_domains.set(
                self.context["request"].user.company.company_domains.filter(
                    id__in=company_domain_ids, is_active=True
                )
            )
        send_invitation_email(invitation)
        return invitation


class SubscriptionActivationSerializer(serializers.Serializer):
    status = serializers.ChoiceField(
        choices=["PENDING_PAYMENT", "ACTIVE", "SUSPENDED"], required=False
    )

    def save(self, **kwargs):
        company = self.context["company"]
        status = self.validated_data.get("status", "ACTIVE")
        company.subscription_status = status
        if status == "ACTIVE":
            company.subscription_activated_at = timezone.now()
        else:
            company.subscription_activated_at = None
        company.save(update_fields=["subscription_status", "subscription_activated_at"])
        return company


class InvitationAcceptanceSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=255, required=False, allow_blank=True)
    first_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    last_name = serializers.CharField(max_length=150, required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, min_length=8)

    def validate(self, data):
        invitation = self.context["invitation"]
        if not data.get("full_name") and not data.get("first_name"):
            raise serializers.ValidationError({"first_name": "Ce champ est obligatoire."})
        if invitation.status != "PENDING":
            raise serializers.ValidationError("Invitation already used or cancelled.")
        if User.objects.filter(email__iexact=invitation.email).exists():
            raise serializers.ValidationError("A user with this email already exists.")
        if (
            invitation.company.users.filter(is_active=True).count()
            >= company_license_limit()
        ):
            raise serializers.ValidationError(
                f"Licence Gratuite limitee a {company_license_limit()} utilisateurs actifs."
            )
        return data

    def save(self, **kwargs):
        invitation = self.context["invitation"]
        full_name = self.validated_data.get("full_name", "").strip()
        first_name = self.validated_data.get("first_name", "").strip()
        last_name = self.validated_data.get("last_name", "").strip()
        if full_name and not first_name:
            parts = full_name.split(" ", 1)
            first_name = parts[0]
            last_name = parts[1] if len(parts) > 1 else last_name
        user = User.objects.create_user(
            username=invitation.email,
            email=invitation.email,
            password=self.validated_data["password"],
            first_name=first_name,
            last_name=last_name,
            company=invitation.company,
            role=invitation.role,
            is_active=True,
            is_pending=False,
        )
        user.assigned_domains.set(invitation.domains.all())
        if user.role == "LECTEUR":
            user.assigned_company_domains.clear()
        elif user.role == "ANALYSTE" and not invitation.company_domains.exists():
            user.assigned_company_domains.set(
                invitation.company.company_domains.filter(is_active=True)
            )
        else:
            user.assigned_company_domains.set(invitation.company_domains.all())
        invitation.invited_user = user
        invitation.status = "ACCEPTED"
        invitation.accepted_at = timezone.now()
        invitation.save(update_fields=["invited_user", "status", "accepted_at"])
        return user


class TeamMemberAssignmentSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=["LECTEUR", "ANALYSTE"], required=False)
    domain_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, required=False
    )
    company_domain_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, required=False
    )

    def save(self, **kwargs):
        user = self.context["target_user"]
        manager = self.context["manager"]
        if "role" in self.validated_data:
            user.role = self.validated_data["role"]
            user.save(update_fields=["role"])
        if "domain_ids" in self.validated_data:
            allowed_domain_ids = set(
                manager.company.subscribed_domains.values_list("id", flat=True)
            )
            requested_domain_ids = set(self.validated_data["domain_ids"])
            invalid_domain_ids = sorted(requested_domain_ids - allowed_domain_ids)
            if invalid_domain_ids:
                raise serializers.ValidationError(
                    {
                        "domain_ids": "Les domaines assignés doivent appartenir aux domaines souscrits de l'entreprise."
                    }
                )
            user.assigned_domains.set(
                Domain.objects.filter(id__in=self.validated_data["domain_ids"])
            )
        if "company_domain_ids" in self.validated_data:
            allowed_company_domain_ids = set(
                manager.company.company_domains.values_list("id", flat=True)
            )
            requested_company_domain_ids = set(
                self.validated_data["company_domain_ids"]
            )
            invalid_company_domain_ids = sorted(
                requested_company_domain_ids - allowed_company_domain_ids
            )
            if invalid_company_domain_ids:
                raise serializers.ValidationError(
                    {
                        "company_domain_ids": "Assigned company domains must belong to the company's selected domains."
                    }
                )
            user.assigned_company_domains.set(
                CompanyDomain.objects.filter(
                    id__in=self.validated_data["company_domain_ids"], is_active=True
                )
            )
        return user


# --- RÉINITIALISATION DE MOT DE PASSE ---


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uidb64 = serializers.CharField()
    token = serializers.CharField()
    new_password = serializers.CharField(write_only=True, min_length=8)

    def validate(self, data):
        try:
            uid = force_str(urlsafe_base64_decode(data["uidb64"]))
            user = User.objects.get(pk=uid)
        except (TypeError, ValueError, OverflowError, User.DoesNotExist):
            raise serializers.ValidationError("Lien invalide.")
        if not default_token_generator.check_token(user, data["token"]):
            raise serializers.ValidationError("Lien expiré.")
        data["user"] = user
        return data


class UserProfileUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        # L'utilisateur ne peut modifier que son nom et son prénom
        fields = ["first_name", "last_name"]
