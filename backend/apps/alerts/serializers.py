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
    assigned_to_name = serializers.ReadOnlyField(source="assigned_to.get_full_name")
    assigned_to_email = serializers.ReadOnlyField(source="assigned_to.email")
    legal_text_title = serializers.ReadOnlyField(source="legal_text.title")

    class Meta:
        model = Task
        fields = "__all__"


class TaskWorkflowSerializer(serializers.ModelSerializer):
    class Meta:
        model = Task
        fields = [
            "id",
            "title",
            "description",
            "status",
            "report",
            "manager_feedback",
            "assigned_to",
            "reviewed_by",
        ]
        # Suppression de 'assigned_to' d'ici pour autoriser la modification
        read_only_fields = ["title", "description"]

    def update(self, instance, validated_data):
        user = self.context["request"].user
        date_now = timezone.now().strftime("%d/%m/%Y %H:%M")

        # --- 1. GESTION DE LA RÉASSIGNATION (MANAGER UNIQUEMENT) ---
        if user.role == "MANAGER" and "assigned_to" in validated_data:
            instance.assigned_to = validated_data.get("assigned_to")
            # Si on ne fait que réassigner, on sauvegarde et on s'arrête
            if len(validated_data) == 1:
                instance.save()
                return instance

        # --- 2. LOGIQUE ANALYSTE ---
        if user.role == "ANALYSTE":
            if instance.status in ["pending", "in_progress", "rejected"]:
                new_report_content = validated_data.get("report", instance.report)
                new_status = validated_data.get("status", instance.status)

                if new_status == "completed":
                    report_entry = f"--- Version soumise le {date_now} ---\n{new_report_content}\n\n"
                    instance.report = report_entry + (instance.report or "")
                    instance.status = "completed"
                else:
                    instance.report = new_report_content
                    instance.status = "in_progress"
            else:
                raise serializers.ValidationError(
                    "Action impossible : la tâche est déjà validée ou en cours de revue."
                )

        # --- 3. LOGIQUE MANAGER (FEEDBACK / VALIDATION) ---
        elif user.role == "MANAGER":
            # Si le manager essaie de changer le statut ou le feedback
            if "status" in validated_data or "manager_feedback" in validated_data:
                if instance.status == "completed":
                    new_feedback = validated_data.get("manager_feedback")
                    if new_feedback:
                        feedback_entry = (
                            f"--- Feedback du {date_now} ---\n{new_feedback}\n\n"
                        )
                        instance.manager_feedback = feedback_entry + (
                            instance.manager_feedback or ""
                        )

                    new_status = validated_data.get("status")
                    if new_status in ["validated", "rejected"]:
                        instance.status = new_status
                        instance.reviewed_by = user
                else:
                    # On bloque uniquement si ce n'est pas une réassignation
                    raise serializers.ValidationError(
                        "Le rapport doit être au statut 'completed' pour être validé ou rejeté."
                    )

        instance.save()
        return instance


class NotificationSerializer(serializers.ModelSerializer):
    # On ajoute ces champs pour que le Frontend puisse afficher des infos
    # sans refaire une requête sur la Task
    task_title = serializers.ReadOnlyField(source="task.title")
    created_at_formatted = serializers.SerializerMethodField()

    class Meta:
        model = Notification
        fields = [
            "id",
            "title",
            "notification_type",
            "message",
            "company",
            "metadata",
            "task",
            "task_title",
            "is_read",
            "created_at",
            "created_at_formatted",
        ]
        read_only_fields = ["id", "created_at"]

    def get_created_at_formatted(self, obj):
        # Pour afficher "Il y a 5 min" ou la date propre en React
        return obj.created_at.strftime("%d/%m/%Y %H:%M")
