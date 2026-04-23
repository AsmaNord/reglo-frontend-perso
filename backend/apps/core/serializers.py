from django.utils import timezone
from rest_framework import serializers

from .models import Company, CompanyDomain, CompanyInvitation, Domain, Sector, User


class DomainSerializer(serializers.ModelSerializer):
    class Meta:
        model = Domain
        fields = ["id", "name", "description"]


class CompanyDomainSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanyDomain
        fields = ["id", "key", "label", "description", "aliases", "is_active"]


class SectorSerializer(serializers.ModelSerializer):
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
        ]


class SignupSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=255)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    company_name = serializers.CharField(max_length=255)
    registration_number = serializers.CharField(max_length=100, required=False)
    sector_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, allow_empty=True, required=False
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

    def create(self, validated_data):
        sector_ids = validated_data.pop("sector_ids", [])
        domain_ids = validated_data.pop("domain_ids", [])
        company_domain_ids = validated_data.pop("company_domain_ids", [])
        full_name = validated_data.pop("full_name")

        company = Company.objects.create(
            name=validated_data["company_name"],
            registration_number=validated_data.get("registration_number", ""),
            verification_status="PENDING",
            subscription_status="INACTIVE",
        )

        chosen_sectors = list(Sector.objects.filter(id__in=sector_ids))
        company.sectors.add(*chosen_sectors)

        selected_domains = list(Domain.objects.filter(id__in=domain_ids))
        if not selected_domains:
            auto_domains = []
            for sector in chosen_sectors:
                auto_domains.extend(sector.default_domains.all())
            selected_domains = list({domain.id: domain for domain in auto_domains}.values())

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
                {
                    company_domain.id: company_domain
                    for company_domain in auto_company_domains
                }.values()
            )

        if selected_company_domains:
            company.company_domains.add(*selected_company_domains)

        user = User.objects.create_user(
            username=validated_data["email"],
            email=validated_data["email"],
            password=validated_data["password"],
            first_name=full_name,
            company=company,
            role="MANAGER",
            is_active=False,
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
                manager.save(update_fields=["is_active"])
        else:
            company.verification_status = "REJECTED"
            company.verified_at = None

        company.save(
            update_fields=["verification_status", "verification_notes", "verified_at"]
        )
        return company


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
        company.save(
            update_fields=["subscription_status", "subscription_activated_at"]
        )
        return company


class CompanyInvitationSerializer(serializers.ModelSerializer):
    domain_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, required=False
    )
    domains = DomainSerializer(many=True, read_only=True)
    company_domain_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, required=False
    )
    company_domains = CompanyDomainSerializer(many=True, read_only=True)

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
        ]

    def validate(self, attrs):
        request = self.context["request"]
        if request.user.role != "MANAGER":
            raise serializers.ValidationError("Only managers can invite collaborators.")
        if not request.user.company:
            raise serializers.ValidationError("Manager must belong to a company.")
        domain_ids = attrs.get("domain_ids", [])
        if domain_ids:
            allowed_domain_ids = set(
                request.user.company.subscribed_domains.values_list("id", flat=True)
            )
            invalid_domain_ids = sorted(set(domain_ids) - allowed_domain_ids)
            if invalid_domain_ids:
                raise serializers.ValidationError(
                    {
                        "domain_ids": (
                            "Assigned domains must belong to the company's subscribed domains."
                        )
                    }
                )
        company_domain_ids = attrs.get("company_domain_ids", [])
        if company_domain_ids:
            allowed_company_domain_ids = set(
                request.user.company.company_domains.values_list("id", flat=True)
            )
            invalid_company_domain_ids = sorted(
                set(company_domain_ids) - allowed_company_domain_ids
            )
            if invalid_company_domain_ids:
                raise serializers.ValidationError(
                    {
                        "company_domain_ids": (
                            "Assigned company domains must belong to the company's selected domains."
                        )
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
        if company_domain_ids:
            invitation.company_domains.set(
                CompanyDomain.objects.filter(id__in=company_domain_ids, is_active=True)
            )
        return invitation


class InvitationAcceptanceSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=255)
    password = serializers.CharField(write_only=True, min_length=8)

    def validate(self, attrs):
        invitation = self.context["invitation"]
        if User.objects.filter(email=invitation.email).exists():
            raise serializers.ValidationError(
                {"email": "A user with this email already exists."}
            )
        return attrs

    def save(self, **kwargs):
        invitation = self.context["invitation"]
        if invitation.status != "PENDING":
            raise serializers.ValidationError("Invitation is no longer pending.")

        user = User.objects.create_user(
            username=invitation.email,
            email=invitation.email,
            password=self.validated_data["password"],
            first_name=self.validated_data["full_name"],
            company=invitation.company,
            role=invitation.role,
            is_active=True,
        )
        user.assigned_domains.set(invitation.domains.all())
        user.assigned_company_domains.set(invitation.company_domains.all())

        invitation.status = "ACCEPTED"
        invitation.invited_user = user
        invitation.accepted_at = timezone.now()
        invitation.save(update_fields=["status", "invited_user", "accepted_at"])
        return user


class TeamMemberAssignmentSerializer(serializers.Serializer):
    role = serializers.ChoiceField(choices=["MANAGER", "COLLABORATOR"], required=False)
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
                        "domain_ids": (
                            "Assigned domains must belong to the company's subscribed domains."
                        )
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
                        "company_domain_ids": (
                            "Assigned company domains must belong to the company's selected domains."
                        )
                    }
                )
            user.assigned_company_domains.set(
                CompanyDomain.objects.filter(
                    id__in=self.validated_data["company_domain_ids"], is_active=True
                )
            )
        return user
