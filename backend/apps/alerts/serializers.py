from rest_framework import serializers
from .models import Alert,Task


class AlertSerializer(serializers.ModelSerializer):
    class Meta:
        model = Alert
        fields = [
            "id",
            "user",
            "version",
            "rule",
            "alert_type",
            "severity",
            "status",
            "content_excerpt",
            "created_at",
        ]
        # 'user' is read-only because it's set automatically from the request context.
        read_only_fields = ["id", "user", "created_at"]

    def create(self, validated_data):
        # Automatically assign the logged-in user to the new alert.
        validated_data["user"] = self.context["request"].user
        return super().create(validated_data)

class TaskSerializer(serializers.ModelSerializer):
    assigned_to_name = serializers.ReadOnlyField(source='assigned_to.get_full_name')
    assigned_to_email = serializers.ReadOnlyField(source='assigned_to.email')
    legal_text_title = serializers.ReadOnlyField(source='legal_text.title')

    class Meta:
        model = Task
        fields = '__all__' # Cela inclut tous les champs du modèle Task