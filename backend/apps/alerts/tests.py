from django.test import TestCase

from apps.alerts.models import Notification, Task
from apps.alerts.services import get_notification_recipients
from apps.core.models import Company, Domain, User


class NotificationRecipientTests(TestCase):
    def test_returns_manager_and_matching_collaborators_only(self):
        company = Company.objects.create(name="Acme")
        domain_hse = Domain.objects.create(name="HSE")
        domain_finance = Domain.objects.create(name="Finance")

        manager = User.objects.create_user(
            username="manager@example.com",
            email="manager@example.com",
            password="StrongPass123",
            company=company,
            role="MANAGER",
        )
        matching = User.objects.create_user(
            username="match@example.com",
            email="match@example.com",
            password="StrongPass123",
            company=company,
            role="COLLABORATOR",
        )
        non_matching = User.objects.create_user(
            username="other@example.com",
            email="other@example.com",
            password="StrongPass123",
            company=company,
            role="COLLABORATOR",
        )

        matching.assigned_domains.add(domain_hse)
        non_matching.assigned_domains.add(domain_finance)

        recipients = get_notification_recipients(company, [domain_hse.id])

        self.assertQuerySetEqual(
            recipients.order_by("email"),
            [manager.email, matching.email],
            transform=lambda user: user.email,
        )


class NotificationPayloadTests(TestCase):
    def test_assignment_and_submission_notifications_include_company_title_metadata(self):
        company = Company.objects.create(name="Acme")
        manager = User.objects.create_user(
            username="manager2@example.com",
            email="manager2@example.com",
            password="StrongPass123",
            company=company,
            role="MANAGER",
        )
        analyst = User.objects.create_user(
            username="analyst@example.com",
            email="analyst@example.com",
            password="StrongPass123",
            company=company,
            role="ANALYSTE",
        )

        task = Task.objects.create(
            company=company,
            assigned_to=analyst,
            title="Analyse réglementaire",
            description="Préparer le rapport",
        )

        assignment = Notification.objects.get(
            user=analyst, notification_type="ASSIGNMENT"
        )
        self.assertEqual(assignment.company, company)
        self.assertEqual(assignment.title, "Nouvelle mission assignée")
        self.assertFalse(assignment.is_read)
        self.assertEqual(assignment.metadata["task_id"], task.id)
        self.assertFalse(hasattr(assignment, "target_url"))

        task.status = "completed"
        task.save(update_fields=["status"])

        submission = Notification.objects.get(
            user=manager, notification_type="SUBMISSION"
        )
        self.assertEqual(submission.company, company)
        self.assertEqual(submission.title, "Rapport à valider")
        self.assertIn("Rapport à valider", submission.message)
        self.assertEqual(submission.metadata["submitted_by"], analyst.id)
