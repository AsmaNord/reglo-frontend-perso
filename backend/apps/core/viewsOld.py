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
from django.utils.crypto import get_random_string
from django.contrib.auth.hashers import make_password
from django.core.mail import send_mail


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


class MyTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        # On récupère l'email envoyé par React
        email = attrs.get("email")
        
        # Si on a un email mais pas de username, on remplit 'username'
        # car SimpleJWT est programmé pour chercher 'username'
        if email:
            attrs["username"] = email
            
        # IMPORTANT : On retire 'email' des attributs avant le super().validate
        # sinon Django râle car il ne connaît pas ce champ dans sa validation de base
        if "email" in attrs and self.username_field != 'email':
            attrs.pop("email")

        try:
            # On valide avec le username qu'on vient de remplir
            data = super().validate(attrs)
        except Exception as e:
            # Si ça échoue ici, c'est que le mot de passe ou l'email est faux
            raise exceptions.AuthenticationFailed(
                "Email ou mot de passe incorrect."
            )

        if not self.user.is_active:
            raise exceptions.AuthenticationFailed(
                "Votre compte est en attente de validation."
            )

        # On ajoute les infos pour le localStorage de React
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

class InviteCollaboratorView(APIView):
    def post(self, request):
        manager = request.user
        email = request.data.get('email')
        role = request.data.get('role', 'LECTEUR')

        # 1. Vérifier si l'utilisateur est bien un MANAGER
        if manager.role != 'MANAGER':
            return Response({"error": "Seul un manager peut inviter des collaborateurs"}, status=403)

        # 2. Vérifier le quota (limite de 5 au total dans la company)
        current_count = User.objects.filter(company=manager.company).count()
        if current_count >= 5:
            return Response({"error": "Quota de 5 membres atteint pour votre entreprise"}, status=400)

        # 3. Vérifier si l'email existe déjà
        if User.objects.filter(email=email).exists():
            return Response({"error": "Cet email est déjà utilisé"}, status=400)

        # 4. Créer l'utilisateur en mode "Pending"
        # On utilise l'email comme username pour que tout soit aligné
        new_user = User.objects.create(
            username=email,
            email=email,
            company=manager.company,
            role=role,
            is_pending=True,
            is_active=False
        )
        new_user.set_unusable_password() 
        new_user.save()

        # --- CODE D'ENVOI D'EMAIL À AJOUTER ICI ---
        setup_link = f"http://localhost:5173/setup-password?email={email}"
        subject = "Invitation à rejoindre l'équipe Reglo"
        message = f"Bonjour,\n\nVous avez été invité à rejoindre Reglo. Cliquez sur le lien suivant pour choisir votre mot de passe et activer votre compte : {setup_link}"
        from_email = "admin@reglo.com"
        
        try:
            send_mail(subject, message, from_email, [email])
            print(f"DEBUG: Email d'invitation réellement envoyé à {email}")
        except Exception as e:
            print(f"ERREUR ENVOI EMAIL: {e}")
        # ------------------------------------------

        return Response({"message": "Invitation envoyée avec succès"}, status=201)
    
class MyTeamListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        # Sécurité : on s'assure que l'utilisateur a une entreprise
        if not request.user.company:
            return Response([], status=200)
            
        # Récupérer les membres de l'entreprise (sauf soi-même)
        team = User.objects.filter(company=request.user.company).exclude(id=request.user.id)
        serializer = UserSerializer(team, many=True)
        return Response(serializer.data, status=200)
    
class DeleteCollaboratorView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, user_id):
        manager = request.user
        # On cherche l'utilisateur qui appartient à la MEME entreprise
        # Sécurité : On vérifie que le manager ne se supprime pas lui-même ici
        user_to_delete = get_object_or_404(User, id=user_id, company=manager.company)
        
        if user_to_delete == manager:
            return Response({"error": "Vous ne pouvez pas vous supprimer vous-même"}, status=400)

        user_to_delete.delete()
        return Response({"message": "Collaborateur supprimé avec succès"}, status=200)
    
class SetupPasswordView(APIView):
    # Cette vue doit être publique car l'utilisateur n'est pas encore connecté
    permission_classes = [] 

    def post(self, request):
        email = request.data.get('email')
        password = request.data.get('password')

        if not email or not password:
            return Response({"error": "Données incomplètes"}, status=status.HTTP_400_BAD_REQUEST)

        try:
            # On cherche l'utilisateur qui est encore en attente
            user = User.objects.get(email=email, is_pending=True)
            
            # Utilisation de set_password pour un hachage propre et compatible
            user.set_password(password) 
            
            user.is_pending = False
            user.is_active = True 
            user.save()

            return Response({"message": "Compte activé avec succès"}, status=status.HTTP_200_OK)

        except User.DoesNotExist:
            # Ce bloc est obligatoire pour gérer le cas où l'email n'est pas trouvé
            return Response(
                {"error": "Lien invalide ou compte déjà activé"}, 
                status=status.HTTP_404_NOT_FOUND
            )
        
class UpdateCollaboratorRoleView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, user_id):
        manager = request.user
        new_role = request.data.get('role')

        # 1. Sécurité : Seul un MANAGER peut changer les rôles
        if manager.role != 'MANAGER':
            return Response({"error": "Action non autorisée"}, status=status.HTTP_403_FORBIDDEN)

        # 2. Sécurité : On cherche l'utilisateur SEULEMENT s'il appartient à la même entreprise
        user_to_update = get_object_or_404(User, id=user_id, company=manager.company)

        # 3. Vérification du rôle envoyé
        if new_role not in ['ANALYSTE', 'LECTEUR']:
            return Response({"error": "Rôle invalide"}, status=status.HTTP_400_BAD_REQUEST)

        # 4. Mise à jour
        user_to_update.role = new_role
        user_to_update.save()

        return Response({
            "message": f"Rôle de {user_to_update.email} mis à jour en {new_role}",
            "role": new_role
        }, status=status.HTTP_200_OK)