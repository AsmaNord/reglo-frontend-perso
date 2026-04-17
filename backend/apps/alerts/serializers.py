from rest_framework import serializers
from .models import Alert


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
