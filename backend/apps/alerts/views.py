from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from .models import Alert,Task
from .serializers import AlertSerializer, TaskSerializer


class AlertViewSet(viewsets.ModelViewSet):
    """
    API endpoint for users to manage their regulatory tracking keywords.
    """

    serializer_class = AlertSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        # A user should only see and manage their own alerts
        return Alert.objects.filter(user=self.request.user).order_by("-created_at")

class TaskViewSet(viewsets.ModelViewSet):
    queryset = Task.objects.all()
    # serializer_class = TaskSerializer # On va le commenter pour l'instant
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        # Pour Reglo, on veut que le manager voie les tâches de son entreprise
        # Pour l'instant, on retourne tout pour tester la suppression
        return Task.objects.all()
    
    class TaskViewSet(viewsets.ModelViewSet):
        serializer_class = TaskSerializer
        permission_classes = [IsAuthenticated]

    def get_queryset(self):
        # On retourne toutes les tâches pour que le manager puisse les voir
        return Task.objects.all()