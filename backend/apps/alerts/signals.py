from django.db.models.signals import post_save
from django.dispatch import receiver
from django.contrib.auth import get_user_model
from .models import Task, Notification

User = get_user_model()

@receiver(post_save, sender=Task)
def task_notification_handler(sender, instance, created, **kwargs):
    """
    Gère la création automatique de notifications selon l'évolution d'une Task.
    """
    
    # 1. NOUVELLE MISSION (Analyste)
    # Déclenché uniquement à la création de la tâche
    if created and instance.assigned_to:
        Notification.objects.create(
            user=instance.assigned_to,
            company=instance.company or instance.assigned_to.company,
            notification_type='ASSIGNMENT',
            title="Nouvelle mission assignée",
            task=instance,
            message=f"Une nouvelle mission vous a été assignée : {instance.title}",
            metadata={
                "task_id": instance.id,
                "legal_text_id": instance.legal_text_id,
                "company_match_id": instance.company_match_id,
            },
        )

    # 2. RAPPORT REJETÉ (Analyste)
    # Déclenché quand le statut passe à 'rejected'
    elif instance.status == 'rejected':
        Notification.objects.create(
            user=instance.assigned_to,
            company=instance.company or instance.assigned_to.company,
            notification_type='SYSTEM_ALERT',
            title="Corrections demandées",
            task=instance,
            message=f"Votre rapport sur « {instance.title} » nécessite des corrections. Consultez le feedback du manager.",
            metadata={
                "task_id": instance.id,
                "legal_text_id": instance.legal_text_id,
                "company_match_id": instance.company_match_id,
                "status": instance.status,
            },
        )

    # 3. RAPPORT SOUMIS (Tous les Managers de l'entreprise)
    # Déclenché quand l'analyste passe le statut à 'completed'
    elif instance.status == 'completed':
        if instance.company:
            # On récupère tous les managers de la même entreprise
            managers = User.objects.filter(company=instance.company, role='MANAGER')
            
            for manager in managers:
                Notification.objects.create(
                    user=manager,
                    company=instance.company,
                    notification_type='SUBMISSION',
                    title="Rapport à valider",
                    task=instance,
                    message=f"Rapport à valider : {instance.assigned_to.get_full_name() or instance.assigned_to.email} a soumis son analyse pour « {instance.title} ».",
                    metadata={
                        "task_id": instance.id,
                        "legal_text_id": instance.legal_text_id,
                        "company_match_id": instance.company_match_id,
                        "submitted_by": instance.assigned_to_id,
                    },
                )
