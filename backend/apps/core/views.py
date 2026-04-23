from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import exceptions, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework_simplejwt.views import TokenObtainPairView

from .models import Company, CompanyDomain, CompanyInvitation, Domain, Sector, User
from .serializers import (
    CompanyDomainSerializer,
    CompanyInvitationSerializer,
    CompanySerializer,
    CompanyVerificationDecisionSerializer,
    CompanyVerificationSerializer,
    DomainSerializer,
    InvitationAcceptanceSerializer,
    SectorSerializer,
    SignupSerializer,
    SubscriptionActivationSerializer,
    TeamMemberAssignmentSerializer,
    UserSerializer,
)


class SectorListView(APIView):
    permission_classes = []

    def get(self, request):
        sectors = Sector.objects.all().order_by("name")
        serializer = SectorSerializer(sectors, many=True)
        return Response(serializer.data)


class DomainListView(APIView):
    permission_classes = []

    def get(self, request):
        domains = Domain.objects.all().order_by("name")
        serializer = DomainSerializer(domains, many=True)
        return Response(serializer.data)


class CompanyDomainListView(APIView):
    permission_classes = []

    def get(self, request):
        company_domains = CompanyDomain.objects.filter(is_active=True).order_by("label")
        serializer = CompanyDomainSerializer(company_domains, many=True)
        return Response(serializer.data)


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)


class SignupView(APIView):
    permission_classes = []

    def post(self, request):
        serializer = SignupSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save()
            return Response(
                {
                    "message": "Demande d'inscription reçue. Votre compte est en attente de validation."
                },
                status=status.HTTP_201_CREATED,
            )
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class MyTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)

        if not self.user.is_active:
            raise exceptions.AuthenticationFailed(
                "Votre compte est en attente de validation par l'administrateur."
            )

        data["username"] = self.user.username
        data["role"] = self.user.role
        data["company_id"] = self.user.company_id
        data["company_verification_status"] = (
            self.user.company.verification_status if self.user.company else None
        )
        data["company_subscription_status"] = (
            self.user.company.subscription_status if self.user.company else None
        )
        return data


class LoginView(TokenObtainPairView):
    serializer_class = MyTokenObtainPairSerializer


class PendingUsersListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != "ADMIN" and not request.user.is_staff:
            return Response({"error": "Accès refusé"}, status=status.HTTP_403_FORBIDDEN)

        pending_users = User.objects.filter(is_active=False).order_by("id")
        serializer = UserSerializer(pending_users, many=True)
        return Response(serializer.data)


class ApproveUserView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, user_id):
        if request.user.role != "ADMIN":
            return Response(
                {"detail": "Permission refusée."}, status=status.HTTP_403_FORBIDDEN
            )

        user_to_approve = get_object_or_404(User, id=user_id)
        user_to_approve.is_active = True
        user_to_approve.save(update_fields=["is_active"])

        if user_to_approve.company:
            user_to_approve.company.verification_status = "VERIFIED"
            user_to_approve.company.verified_at = timezone.now()
            user_to_approve.company.save(update_fields=["verification_status", "verified_at"])

        return Response(
            {"detail": f"L'utilisateur {user_to_approve.email} a ete active."},
            status=status.HTTP_200_OK,
        )


class PendingCompanyVerificationListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != "ADMIN":
            return Response(
                {"detail": "Permission refusée."}, status=status.HTTP_403_FORBIDDEN
            )

        companies = Company.objects.filter(verification_status="PENDING").order_by(
            "-created_at"
        )
        serializer = CompanyVerificationSerializer(companies, many=True)
        return Response(serializer.data)


class CompanyVerificationReviewView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, company_id):
        if request.user.role != "ADMIN":
            return Response(
                {"detail": "Permission refusée."}, status=status.HTTP_403_FORBIDDEN
            )

        company = get_object_or_404(Company, id=company_id)
        serializer = CompanyVerificationDecisionSerializer(
            data=request.data, context={"company": company}
        )
        serializer.is_valid(raise_exception=True)
        company = serializer.save()
        return Response(CompanySerializer(company).data)


class SubscriptionActivationView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, company_id):
        company = get_object_or_404(Company, id=company_id)
        if request.user.role not in ["ADMIN", "MANAGER"]:
            return Response(
                {"detail": "Permission refusée."}, status=status.HTTP_403_FORBIDDEN
            )
        if request.user.role == "MANAGER" and request.user.company_id != company.id:
            return Response(
                {"detail": "Permission refusée."}, status=status.HTTP_403_FORBIDDEN
            )
        if company.verification_status != "VERIFIED":
            return Response(
                {"detail": "Company must be verified before activation."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = SubscriptionActivationSerializer(
            data=request.data, context={"company": company}
        )
        serializer.is_valid(raise_exception=True)
        company = serializer.save()
        return Response(CompanySerializer(company).data)


class TeamInvitationListCreateView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if request.user.role != "MANAGER" or not request.user.company:
            return Response(
                {"detail": "Permission refusée."}, status=status.HTTP_403_FORBIDDEN
            )
        invitations = CompanyInvitation.objects.filter(
            company=request.user.company
        ).order_by("-invited_at")
        serializer = CompanyInvitationSerializer(invitations, many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = CompanyInvitationSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        invitation = serializer.save()
        return Response(
            CompanyInvitationSerializer(invitation).data,
            status=status.HTTP_201_CREATED,
        )


class InvitationAcceptView(APIView):
    permission_classes = []

    def post(self, request, invitation_id):
        invitation = get_object_or_404(CompanyInvitation, id=invitation_id)
        serializer = InvitationAcceptanceSerializer(
            data=request.data, context={"invitation": invitation}
        )
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class TeamMemberAssignmentView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, user_id):
        if request.user.role != "MANAGER" or not request.user.company:
            return Response(
                {"detail": "Permission refusée."}, status=status.HTTP_403_FORBIDDEN
            )

        target_user = get_object_or_404(
            User, id=user_id, company=request.user.company, role="COLLABORATOR"
        )
        serializer = TeamMemberAssignmentSerializer(
            data=request.data,
            context={"target_user": target_user, "manager": request.user},
        )
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserSerializer(user).data)
