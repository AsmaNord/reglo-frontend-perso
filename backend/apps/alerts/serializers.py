from rest_framework import serializers
from .models import Alert, Task, Notification
from django.utils import timezone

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
        read_only_fields = ["id", "user", "created_at"]

    def create(self, validated_data):
        # Assigne automatiquement l'utilisateur connecté à l'alerte
        validated_data["user"] = self.context["request"].user
        return super().create(validated_data)

class TaskSerializer(serializers.ModelSerializer):
    assigned_to_name = serializers.ReadOnlyField(source='assigned_to.get_full_name')
    assigned_to_email = serializers.ReadOnlyField(source='assigned_to.email')
    legal_text_title = serializers.ReadOnlyField(source='legal_text.title')

    class Meta:
        model = Task
        fields = '__all__'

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
        date_now = timezone.now().strftime("%d/%m/%Y %H:%M")
        
        # --- LOGIQUE ANALYSTE ---
        if user.role == 'ANALYSTE':
            # L'analyste peut modifier tant que ce n'est pas validé
            if instance.status in ['pending', 'in_progress', 'rejected']:
                new_report_content = validated_data.get('report', instance.report)
                new_status = validated_data.get('status', instance.status)

                # Cas 1 : Soumission définitive au Manager
                if new_status == 'completed':
                    report_entry = f"--- Version soumise le {date_now} ---\n{new_report_content}\n\n"
                    # On empile le nouveau rapport au-dessus de l'historique
                    instance.report = report_entry + (instance.report or "")
                    instance.status = 'completed'
                
                # Cas 2 : Simple sauvegarde de brouillon (statut in_progress)
                else:
                    instance.report = new_report_content
                    instance.status = 'in_progress'
            else:
                raise serializers.ValidationError("Action impossible : la tâche est déjà validée ou en cours de revue.")

        # --- LOGIQUE MANAGER ---
        elif user.role == 'MANAGER':
            # Le manager n'intervient que sur les tâches soumises ('completed')
            if instance.status == 'completed':
                new_feedback = validated_data.get('manager_feedback')
                
                if new_feedback:
                    feedback_entry = f"--- Feedback du {date_now} ---\n{new_feedback}\n\n"
                    # On empile le feedback au-dessus de l'historique
                    instance.manager_feedback = feedback_entry + (instance.manager_feedback or "")
                
                new_status = validated_data.get('status')
                if new_status in ['validated', 'rejected']:
                    instance.status = new_status
                    instance.reviewed_by = user
            else:
                raise serializers.ValidationError("Le rapport n'est pas en attente de revue (statut 'completed' requis).")

        instance.save()
        return instance

class NotificationSerializer(serializers.ModelSerializer):
    # On ajoute ces champs pour que le Frontend puisse afficher des infos 
    # sans refaire une requête sur la Task
    task_title = serializers.ReadOnlyField(source='task.title')
    created_at_formatted = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = [
            'id', 
            'notification_type', 
            'message', 
            'task', 
            'task_title', 
            'is_read', 
            'created_at', 
            'created_at_formatted'
        ]
        read_only_fields = ['id', 'created_at']

    def get_created_at_formatted(self, obj):
        # Pour afficher "Il y a 5 min" ou la date propre en React
        return obj.created_at.strftime("%d/%m/%Y %H:%M")