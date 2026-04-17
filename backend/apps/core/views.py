from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status  # Import important pour les codes de succès/erreur
from rest_framework.permissions import IsAuthenticated
from .serializers import (
    UserSerializer,
    SignupSerializer,
)
from .models import Sector, User
from .serializers import SectorSerializer
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer
from rest_framework import exceptions
from django.shortcuts import get_object_or_404


class SectorListView(APIView):
    permission_classes = (
        []
    )  # Public pour que les futurs inscrits puissent voir la liste

    def get(self, request):
        sectors = Sector.objects.all()
        serializer = SectorSerializer(sectors, many=True)
        return Response(serializer.data)


class CurrentUserView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        serializer = UserSerializer(request.user)
        return Response(serializer.data)


# --- AJOUT DE LA VUE D'INSCRIPTION ---
class SignupView(APIView):
    # On vide les permissions car un visiteur n'est pas encore connecté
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


# On personnalise le message d'erreur si le compte n'est pas activé
class MyTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        data = super().validate(attrs)

        # Si l'utilisateur n'est pas actif, on refuse la connexion
        if not self.user.is_active:
            raise exceptions.AuthenticationFailed(
                "Votre compte est en attente de validation par l'administrateur."
            )

        # On peut ajouter des infos de l'utilisateur dans la réponse
        data["username"] = self.user.username
        data["role"] = self.user.role
        return data


class LoginView(TokenObtainPairView):
    serializer_class = MyTokenObtainPairSerializer


class PendingUsersListView(APIView):
    # Seul un utilisateur authentifié et admin peut voir cette liste
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # On vérifie si celui qui demande est bien un admin (ou a le rôle ADMIN)
        if request.user.role != "ADMIN" and not request.user.is_staff:
            return Response({"error": "Accès refusé"}, status=status.HTTP_403_FORBIDDEN)

        # On récupère les utilisateurs non actifs (en attente)
        pending_users = User.objects.filter(is_active=False)
        serializer = UserSerializer(pending_users, many=True)
        return Response(serializer.data)


class ApproveUserView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, user_id):
        # Sécurité : Seul un ADMIN peut valider d'autres utilisateurs
        if request.user.role != "ADMIN":
            return Response(
                {"detail": "Permission refusée."}, status=status.HTTP_403_FORBIDDEN
            )

        # On récupère l'utilisateur ou on renvoie 404
        user_to_approve = get_object_or_404(User, id=user_id)
        user_to_approve.is_active = True
        user_to_approve.save()

        return Response(
            {"detail": f"L'utilisateur {user_to_approve.email} a été activé."},
            status=status.HTTP_200_OK,
        )
