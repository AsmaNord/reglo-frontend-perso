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

class TaskWorkflowSerializer(serializers.ModelSerializer):
    class Meta:
        model = Task
        fields = [
            'id', 'title', 'description', 'status', 
            'report', 'manager_feedback', 'assigned_to', 'reviewed_by'
        ]
        read_only_fields = ['title', 'description', 'assigned_to']

    def update(self, instance, validated_data):
        user = self.context['request'].user
        
        # LOGIQUE ANALYSTE : Il ne peut que rédiger et soumettre
        if user.role == 'ANALYSTE':
            if instance.status in ['pending', 'in_progress', 'rejected']:
                instance.report = validated_data.get('report', instance.report)
                # Si l'analyste a fini, le statut passe à 'completed' pour le manager
                if validated_data.get('status') == 'completed':
                    instance.status = 'completed'
            else:
                raise serializers.ValidationError("Vous ne pouvez plus modifier ce rapport car il est en cours de revue ou validé.")

        # LOGIQUE MANAGER : Il ne peut que donner son feedback et changer le statut final
        elif user.role == 'MANAGER':
            if instance.status == 'completed':
                instance.manager_feedback = validated_data.get('manager_feedback', instance.manager_feedback)
                new_status = validated_data.get('status')
                if new_status in ['validated', 'rejected']:
                    instance.status = new_status
                    instance.reviewed_by = user
            else:
                raise serializers.ValidationError("Le rapport n'a pas encore été soumis par l'analyste.")

        instance.save()
        return instance