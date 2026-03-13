from rest_framework import serializers
from .models import Alert


class AlertSerializer(serializers.ModelSerializer):
    class Meta:
        model = Alert
        fields = ["id", "keyword", "created_at"]
        read_only_fields = ["id", "created_at"]

    def create(self, validated_data):
        # We automatically link the alert to the user who is logged in
        validated_data["user"] = self.context["request"].user
        return super().create(validated_data)
