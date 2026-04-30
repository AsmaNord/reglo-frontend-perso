from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from .models import Alert, Task
from .serializers import AlertSerializer, TaskSerializer, TaskWorkflowSerializer # Import ajouté ici

class AlertViewSet(viewsets.ModelViewSet):
    """
    API endpoint pour gérer les alertes.
    """
    serializer_class = AlertSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        # Un utilisateur ne voit que ses propres alertes
        return Alert.objects.filter(user=self.request.user).order_by("-created_at")

class TaskViewSet(viewsets.ModelViewSet):
    """
    API endpoint pour gérer les tâches (Missions).
    Accessible par Managers et Analystes.
    """
    permission_classes = [IsAuthenticated]

    def get_serializer_class(self):
        """
        Cette méthode choisit le serializer automatiquement.
        - Si on met à jour (update/partial_update), on utilise la logique de workflow.
        - Sinon, on utilise le serializer de base.
        """
        if self.action in ['update', 'partial_update']:
            return TaskWorkflowSerializer
        return TaskSerializer

    def get_queryset(self):
        user = self.request.user
        
        # Sécurité : Si l'utilisateur n'est pas authentifié, on ne retourne rien
        if not user.is_authenticated:
            return Task.objects.none()

        # 1. Le MANAGER voit toutes les tâches de son entreprise
        if user.role == 'MANAGER':
            # On s'assure que user.company existe pour éviter une erreur
            if user.company:
                return Task.objects.filter(company=user.company).order_by("-created_at")
            return Task.objects.none()
        
        # 2. L'ANALYSTE (ou autre) ne voit QUE les tâches qui lui sont personnellement assignées
        return Task.objects.filter(assigned_to=user).order_by("-created_at")

    def perform_create(self, serializer):
        # Optionnel : Associe automatiquement la company du manager à la tâche lors de la création
        if self.request.user.role == 'MANAGER':
            serializer.save(company=self.request.user.company)
        else:
            serializer.save()