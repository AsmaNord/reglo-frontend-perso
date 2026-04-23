from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from apps.core.models import Company, CompanyDomain, Domain, Sector, User


class CoreFlowTests(APITestCase):
    def setUp(self):
        self.sector = Sector.objects.create(name="Industrie")
        self.domain = Domain.objects.create(name="HSE")
        self.company_domain, _ = CompanyDomain.objects.get_or_create(
            key="industry_mines",
            defaults={"label": "Industrie et mines"},
        )
        self.assertEqual(self.company_domain.label, "Industrie et mines")
        self.sector.default_domains.add(self.domain)
        self.sector.default_company_domains.add(self.company_domain)
        self.admin = User.objects.create_user(
            username="admin@example.com",
            email="admin@example.com",
            password="AdminPass123",
            role="ADMIN",
            is_active=True,
        )

    def authenticate(self, user):
        self.client.force_authenticate(user=user)

    def test_signup_creates_pending_company_and_manager_with_domains(self):
        response = self.client.post(
            reverse("api-signup"),
            {
                "full_name": "Sara Manager",
                "email": "manager@example.com",
                "password": "StrongPass123",
                "company_name": "Acme",
                "registration_number": "RC-123",
                "sector_ids": [self.sector.id],
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        manager = User.objects.get(email="manager@example.com")
        self.assertEqual(manager.role, "MANAGER")
        self.assertFalse(manager.is_active)
        self.assertEqual(manager.company.verification_status, "PENDING")
        self.assertEqual(manager.company.registration_number, "RC-123")
        self.assertEqual(manager.company.subscribed_domains.count(), 1)
        self.assertEqual(manager.company.company_domains.count(), 1)
        self.assertEqual(manager.assigned_domains.count(), 1)
        self.assertEqual(manager.assigned_company_domains.count(), 1)

    def test_signup_can_use_company_domains_without_requiring_sector_selection(self):
        response = self.client.post(
            reverse("api-signup"),
            {
                "full_name": "Nadia Manager",
                "email": "nadia@example.com",
                "password": "StrongPass123",
                "company_name": "Domain First",
                "registration_number": "RC-456",
                "company_domain_ids": [self.company_domain.id],
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        manager = User.objects.get(email="nadia@example.com")
        self.assertEqual(manager.company.sectors.count(), 0)
        self.assertEqual(manager.company.company_domains.count(), 1)

    def test_admin_can_review_company_verification(self):
        company = Company.objects.create(name="Acme", verification_status="PENDING")
        manager = User.objects.create_user(
            username="manager@example.com",
            email="manager@example.com",
            password="StrongPass123",
            company=company,
            role="MANAGER",
            is_active=False,
        )

        self.authenticate(self.admin)
        response = self.client.post(
            reverse("review-company-verification", args=[company.id]),
            {"decision": "APPROVE", "notes": "KYC complete"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        company.refresh_from_db()
        manager.refresh_from_db()
        self.assertEqual(company.verification_status, "VERIFIED")
        self.assertEqual(company.verification_notes, "KYC complete")
        self.assertTrue(manager.is_active)

    def test_verified_company_can_activate_subscription(self):
        company = Company.objects.create(name="Acme", verification_status="VERIFIED")
        manager = User.objects.create_user(
            username="manager@example.com",
            email="manager@example.com",
            password="StrongPass123",
            company=company,
            role="MANAGER",
            is_active=True,
        )

        self.authenticate(manager)
        response = self.client.post(
            reverse("activate-company-subscription", args=[company.id]),
            {"status": "ACTIVE"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        company.refresh_from_db()
        self.assertEqual(company.subscription_status, "ACTIVE")
        self.assertIsNotNone(company.subscription_activated_at)

    def test_manager_can_invite_and_accept_collaborator(self):
        company = Company.objects.create(
            name="Acme",
            verification_status="VERIFIED",
            subscription_status="ACTIVE",
        )
        company.subscribed_domains.add(self.domain)
        company.company_domains.add(self.company_domain)
        manager = User.objects.create_user(
            username="manager@example.com",
            email="manager@example.com",
            password="StrongPass123",
            company=company,
            role="MANAGER",
            is_active=True,
        )

        self.authenticate(manager)
        invite_response = self.client.post(
            reverse("team-invitations"),
            {
                "email": "collab@example.com",
                "full_name": "Ali Collaborateur",
                "role": "COLLABORATOR",
                "domain_ids": [self.domain.id],
                "company_domain_ids": [self.company_domain.id],
            },
            format="json",
        )

        self.assertEqual(invite_response.status_code, status.HTTP_201_CREATED)
        invitation_id = invite_response.data["id"]

        self.client.force_authenticate(user=None)
        accept_response = self.client.post(
            reverse("accept-invitation", args=[invitation_id]),
            {
                "full_name": "Ali Collaborateur",
                "password": "CollabPass123",
            },
            format="json",
        )

        self.assertEqual(accept_response.status_code, status.HTTP_201_CREATED)
        collaborator = User.objects.get(email="collab@example.com")
        self.assertEqual(collaborator.role, "COLLABORATOR")
        self.assertEqual(collaborator.company, company)
        self.assertEqual(collaborator.assigned_domains.count(), 1)
        self.assertEqual(collaborator.assigned_company_domains.count(), 1)
