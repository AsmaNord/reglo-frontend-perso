from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.core.mail import send_mail
from django.contrib.auth import authenticate
from django.contrib.auth.hashers import make_password
from django.utils.crypto import get_random_string
from django.contrib.auth.tokens import default_token_generator
from django.utils.http import urlsafe_base64_encode
from django.utils.encoding import force_bytes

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
    PasswordResetRequestSerializer,
    PasswordResetConfirmSerializer,
)

# --- VUES DE CONSULTATION (SECTEURS ET DOMAINES) ---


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


# --- AUTHENTIFICATION ET UTILISATEUR COURANT ---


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
        email = (attrs.get("email") or attrs.get("username") or "").strip().lower()
        password = attrs.get("password")

        user = (
            User.objects.filter(email__iexact=email).select_related("company").first()
        )
        if not user or not user.check_password(password):
            raise exceptions.AuthenticationFailed("Email ou mot de passe incorrect.")

        if not user.is_active:
            raise exceptions.AuthenticationFailed(
                "Votre compte est en attente de validation par l'administrateur."
            )

        authenticated_user = authenticate(
            request=self.context.get("request"),
            username=user.email,
            password=password,
        )
        if authenticated_user is None:
            raise exceptions.AuthenticationFailed("Email ou mot de passe incorrect.")

        attrs["email"] = user.email
        data = super().validate(attrs)

        # Data additionnelle pour Reglo (Code Binôme)
        data["username"] = self.user.username
        data["role"] = self.user.role

        data["first_name"] = self.user.first_name
        data["last_name"] = self.user.last_name
        data["email"] = self.user.email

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


# --- ADMINISTRATION ET VALIDATION (ADMIN/STAFF) ---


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
            user_to_approve.company.save(
                update_fields=["verification_status", "verified_at"]
            )

        return Response(
            {"detail": f"L'utilisateur {user_to_approve.email} a été activé."},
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


# --- GESTION DES ABONNEMENTS ET ÉQUIPES ---


class SubscriptionActivationView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, company_id):
        company = get_object_or_404(Company, id=company_id)
        if request.user.role not in ["ADMIN", "MANAGER"]:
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
            CompanyInvitationSerializer(invitation).data, status=status.HTTP_201_CREATED
        )


class InvitationAcceptView(APIView):
    permission_classes = []

    def post(self, request, invitation_id):
        invitation = get_object_or_404(
            CompanyInvitation, id=invitation_id, status="PENDING"
        )
        token = request.data.get("token")
        if token != invitation.token:
            return Response(
                {"detail": "Invitation token invalid."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = InvitationAcceptanceSerializer(
            data=request.data, context={"invitation": invitation}
        )
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class InvitationAcceptByTokenView(APIView):
    permission_classes = []

    def post(self, request, token):
        invitation = get_object_or_404(CompanyInvitation, token=token, status="PENDING")
        serializer = InvitationAcceptanceSerializer(
            data=request.data, context={"invitation": invitation}
        )
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserSerializer(user).data, status=status.HTTP_201_CREATED)


class MyTeamListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        if not request.user.company:
            return Response([], status=200)
        team = User.objects.filter(company=request.user.company).exclude(
            id=request.user.id
        )
        serializer = UserSerializer(team, many=True)
        return Response(serializer.data, status=200)


class DeleteCollaboratorView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, user_id):
        user_to_delete = get_object_or_404(
            User, id=user_id, company=request.user.company
        )
        if user_to_delete == request.user:
            return Response({"error": "Impossible"}, status=400)
        user_to_delete.delete()
        return Response({"message": "Supprimé"}, status=200)


class TeamMemberAssignmentView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, user_id):
        if request.user.role != "MANAGER" or not request.user.company:
            return Response(
                {"detail": "Permission refusée."}, status=status.HTTP_403_FORBIDDEN
            )
        target_user = get_object_or_404(
            User,
            id=user_id,
            company=request.user.company,
            is_active=True,
            role__in=["LECTEUR", "ANALYSTE"],
        )
        serializer = TeamMemberAssignmentSerializer(
            data=request.data,
            context={"target_user": target_user, "manager": request.user},
        )
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserSerializer(user).data)


# --- VUES DE RÉCUPÉRATION ET MOT DE PASSE (MOBILE/WEB) ---


class SetupPasswordView(APIView):
    permission_classes = []

    def post(self, request):
        email, password = request.data.get("email"), request.data.get("password")
        try:
            user = User.objects.get(email=email, is_pending=True)
            user.set_password(password)
            user.is_pending, user.is_active = False, True
            user.save()
            return Response({"message": "Compte activé avec succès"}, status=200)
        except User.DoesNotExist:
            return Response({"error": "Lien ou utilisateur invalide"}, status=404)


class PasswordResetRequestView(APIView):
    permission_classes = []

    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        if serializer.is_valid():
            email = serializer.validated_data["email"]
            user = User.objects.filter(email=email).first()
            if user:
                token = default_token_generator.make_token(user)
                uid = urlsafe_base64_encode(force_bytes(user.pk))
                reset_link = (
                    f"http://localhost:5173/password-reset-confirm/{uid}/{token}"
                )
                send_mail(
                    "Reset Password",
                    f"Lien : {reset_link}",
                    "noreply@regolo.dz",
                    [email],
                )
            return Response(
                {"message": "Email envoyé si le compte existe."}, status=200
            )
        return Response(serializer.errors, status=400)


class PasswordResetConfirmView(APIView):
    permission_classes = []

    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        if serializer.is_valid():
            user = serializer.validated_data["user"]
            user.set_password(serializer.validated_data["new_password"])
            user.save()
            return Response(
                {"message": "Mot de passe réinitialisé avec succès"}, status=200
            )
        return Response(serializer.errors, status=400)


from .serializers import (
    UserProfileUpdateSerializer,
)  # Assure-toi de l'ajouter à tes imports en haut


class UserProfileUpdateView(APIView):
    permission_classes = [IsAuthenticated]

    def put(self, request):
        # On récupère l'utilisateur qui fait la requête
        user = request.user

        # On passe l'instance 'user' au serializer pour faire une mise à jour
        # 'partial=True' permet de ne modifier qu'un seul champ si nécessaire
        serializer = UserProfileUpdateSerializer(user, data=request.data, partial=True)

        if serializer.is_valid():
            serializer.save()
            # On renvoie les données mises à jour avec le UserSerializer standard
            # pour que le frontend reçoive l'objet complet
            return Response(UserSerializer(user).data, status=status.HTTP_200_OK)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
