from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from .models import Alert
from .serializers import AlertSerializer


class AlertViewSet(viewsets.ModelViewSet):
    """
    API endpoint for users to manage their regulatory tracking keywords.
    """

    serializer_class = AlertSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        # A user should only see and manage their own alerts
        return Alert.objects.filter(user=self.request.user).order_by("-created_at")
