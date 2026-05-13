from datetime import timedelta

from django.urls import reverse
from django.utils import timezone
from django.contrib import admin
from django.core import mail
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from apps.alerts.models import Task
from apps.core.business_sectors import seed_business_sectors
from apps.core.models import (
    Company,
    CompanyDomain,
    CompanyInvitation,
    Domain,
    Sector,
    User,
)
from apps.core.admin import CompanyAdmin
from apps.regulatory.models import (
    CompanyLegalTextMatch,
    Document,
    DocumentVersion,
    LegalTextDomainMatch,
    LegalTextRecord,
    Source,
)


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

    def test_company_registration_number_is_generated_and_unique(self):
        first = Company.objects.create(name="Generated One")
        second = Company.objects.create(name="Generated Two")

        self.assertRegex(
            first.registration_number,
            r"^REGLO-COMP-\d{8}-[0-9A-Z]{4,8}$",
        )
        self.assertNotEqual(first.registration_number, second.registration_number)

    def test_signup_without_registration_number_generates_one(self):
        response = self.client.post(
            reverse("api-signup"),
            {
                "full_name": "Auto RC",
                "email": "auto@example.com",
                "password": "StrongPass123",
                "company_name": "Auto Company",
                "sector_ids": [self.sector.id],
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        manager = User.objects.get(email="auto@example.com")
        self.assertTrue(manager.company.registration_number.startswith("REGLO-COMP-"))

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

    def test_business_sector_selection_initializes_company_domains(self):
        seed_business_sectors()
        energy_sector = Sector.objects.get(name="Energie et utilités")

        response = self.client.post(
            reverse("api-signup"),
            {
                "full_name": "Energy Manager",
                "email": "energy@example.com",
                "password": "StrongPass123",
                "company_name": "Energy Company",
                "registration_number": "RC-ENERGY",
                "sector_ids": [energy_sector.id],
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        manager = User.objects.get(email="energy@example.com")
        self.assertEqual(
            set(manager.company.company_domains.values_list("key", flat=True)),
            {"energy_utilities", "oil_gas", "electricity"},
        )

    def test_business_sector_seed_is_idempotent_without_duplicate_domains(self):
        seed_business_sectors()
        first_domain_count = CompanyDomain.objects.count()
        first_sector_count = Sector.objects.count()

        seed_business_sectors()

        self.assertEqual(CompanyDomain.objects.count(), first_domain_count)
        self.assertEqual(Sector.objects.count(), first_sector_count)
        self.assertEqual(
            CompanyDomain.objects.filter(key="energy_utilities").count(),
            1,
        )
        self.assertEqual(
            Sector.objects.get(name="Finance, fiscalité et audit")
            .default_company_domains.filter(
                key__in=["finance_tax_audit", "banking", "insurance", "taxation"]
            )
            .count(),
            4,
        )

    def test_business_domain_seed_reuses_existing_label_with_old_key(self):
        CompanyDomain.objects.filter(key="energy_utilities").delete()
        CompanyDomain.objects.update_or_create(
            label="Energie et utilités",
            defaults={
                "key": "legacy_energy_key",
                "description": "Legacy label",
            },
        )

        seed_business_sectors()

        self.assertFalse(CompanyDomain.objects.filter(key="legacy_energy_key").exists())
        self.assertEqual(
            CompanyDomain.objects.filter(label="Energie et utilités").count(),
            1,
        )
        self.assertTrue(CompanyDomain.objects.filter(key="energy_utilities").exists())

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

    def test_admin_user_list_and_edit_use_real_users(self):
        company = Company.objects.create(name="Client Co")
        user = User.objects.create_user(
            username="client@example.com",
            email="client@example.com",
            password="StrongPass123",
            company=company,
            role="LECTEUR",
            is_active=True,
        )

        self.authenticate(self.admin)
        list_response = self.client.get(reverse("admin-user-list"))
        self.assertEqual(list_response.status_code, status.HTTP_200_OK)
        self.assertIn(user.email, [item["email"] for item in list_response.data])

        edit_response = self.client.patch(
            reverse("admin-user-detail", args=[user.id]),
            {"first_name": "Nadia", "role": "ANALYSTE", "is_active": False},
            format="json",
        )

        self.assertEqual(edit_response.status_code, status.HTTP_200_OK)
        user.refresh_from_db()
        self.assertEqual(user.first_name, "Nadia")
        self.assertEqual(user.role, "ANALYSTE")
        self.assertFalse(user.is_active)

    def test_admin_company_list_detail_create(self):
        self.authenticate(self.admin)
        create_response = self.client.post(
            reverse("admin-company-list"),
            {
                "name": "New Company",
                "verification_status": "VERIFIED",
                "subscription_status": "ACTIVE",
                "sector_ids": [self.sector.id],
                "company_domain_ids": [self.company_domain.id],
            },
            format="json",
        )
        self.assertEqual(create_response.status_code, status.HTTP_201_CREATED)
        company_id = create_response.data["id"]
        company = Company.objects.get(id=company_id)
        self.assertTrue(company.registration_number.startswith("REGLO-COMP-"))

        list_response = self.client.get(reverse("admin-company-list"))
        self.assertEqual(list_response.status_code, status.HTTP_200_OK)
        self.assertIn("New Company", [item["name"] for item in list_response.data])

        update_response = self.client.patch(
            reverse("admin-company-detail", args=[company_id]),
            {"name": "Updated Company", "subscription_status": "SUSPENDED"},
            format="json",
        )
        self.assertEqual(update_response.status_code, status.HTTP_200_OK)
        company.refresh_from_db()
        self.assertEqual(company.name, "Updated Company")

    def test_admin_dashboard_returns_real_counts_and_activity(self):
        User.objects.create_user(
            username="pending-dashboard@example.com",
            email="pending-dashboard@example.com",
            password="StrongPass123",
            role="MANAGER",
            is_active=False,
        )
        self.authenticate(self.admin)
        self.client.post(
            reverse("admin-company-list"),
            {"name": "Activity Co"},
            format="json",
        )

        response = self.client.get(reverse("admin-dashboard"))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(response.data["cards"]["pending_users"], 1)
        self.assertGreaterEqual(len(response.data["activities"]), 1)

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

    def test_login_reports_pending_account_when_user_inactive(self):
        company = Company.objects.create(
            name="Pending Login", verification_status="PENDING"
        )
        User.objects.create_user(
            username="pending@example.com",
            email="pending@example.com",
            password="StrongPass123",
            company=company,
            role="MANAGER",
            is_active=False,
        )

        response = self.client.post(
            reverse("token_obtain_pair"),
            {"email": "pending@example.com", "password": "StrongPass123"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertIn("attente de validation", response.data["detail"])

    def test_company_admin_verification_activates_manager(self):
        company = Company.objects.create(
            name="Admin Verified", verification_status="PENDING"
        )
        manager = User.objects.create_user(
            username="admin-verified@example.com",
            email="admin-verified@example.com",
            password="StrongPass123",
            company=company,
            role="MANAGER",
            is_active=False,
        )
        company.verification_status = "VERIFIED"

        CompanyAdmin(Company, admin.site).save_model(None, company, None, True)

        manager.refresh_from_db()
        self.assertTrue(manager.is_active)

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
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
                "role": "ANALYSTE",
                "domain_ids": [self.domain.id],
                "company_domain_ids": [self.company_domain.id],
            },
            format="json",
        )

        self.assertEqual(invite_response.status_code, status.HTTP_201_CREATED)
        invitation = CompanyInvitation.objects.get(id=invite_response.data["id"])
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn(invitation.token, mail.outbox[0].body)

        self.client.force_authenticate(user=None)
        accept_response = self.client.post(
            reverse("accept-invitation-token", args=[invitation.token]),
            {
                "full_name": "Ali Collaborateur",
                "password": "CollabPass123",
            },
            format="json",
        )

        self.assertEqual(accept_response.status_code, status.HTTP_201_CREATED)
        collaborator = User.objects.get(email="collab@example.com")
        self.assertEqual(collaborator.role, "ANALYSTE")
        self.assertEqual(collaborator.company, company)
        self.assertEqual(collaborator.assigned_domains.count(), 1)
        self.assertEqual(collaborator.assigned_company_domains.count(), 1)
        invitation.refresh_from_db()
        self.assertEqual(invitation.status, "ACCEPTED")

        second_accept = self.client.post(
            reverse("accept-invitation-token", args=[invitation.token]),
            {
                "full_name": "Ali Collaborateur",
                "password": "CollabPass123",
            },
            format="json",
        )
        self.assertEqual(second_accept.status_code, status.HTTP_404_NOT_FOUND)


class ManagerEndpointTests(APITestCase):
    def setUp(self):
        self.company_domain, _ = CompanyDomain.objects.update_or_create(
            key="industry_mines",
            defaults={"label": "Industrie et mines"},
        )
        self.other_domain, _ = CompanyDomain.objects.update_or_create(
            key="healthcare_pharma",
            defaults={"label": "Santé et pharmaceutique"},
        )
        self.company = Company.objects.create(name="Acme")
        self.company.company_domains.add(self.company_domain)
        self.other_company = Company.objects.create(name="Other")
        self.other_company.company_domains.add(self.other_domain)
        self.manager = User.objects.create_user(
            username="manager@example.com",
            email="manager@example.com",
            password="StrongPass123",
            company=self.company,
            role="MANAGER",
            is_active=True,
        )
        self.collaborator = User.objects.create_user(
            username="collab@example.com",
            email="collab@example.com",
            password="StrongPass123",
            company=self.company,
            role="ANALYSTE",
            is_active=True,
        )
        self.reader = User.objects.create_user(
            username="reader@example.com",
            email="reader@example.com",
            password="StrongPass123",
            company=self.company,
            role="LECTEUR",
            is_active=True,
        )
        self.reader.assigned_company_domains.add(self.company_domain)
        self.other_manager = User.objects.create_user(
            username="other@example.com",
            email="other@example.com",
            password="StrongPass123",
            company=self.other_company,
            role="MANAGER",
            is_active=True,
        )
        self.source = Source.objects.create(
            name="JORADP",
            base_url="https://www.joradp.dz",
            source_type="PDF",
        )
        self.document = Document.objects.create(
            source=self.source,
            title="JO",
            url="https://example.test/jo.pdf",
            publication_date="2026-04-28",
            content_type="PDF",
        )
        self.version = DocumentVersion.objects.create(
            document=self.document,
            version_hash="hash",
            extracted_text="text",
            extraction_method="Text-Mining",
            language="fr",
        )
        self.legal_text = LegalTextRecord.objects.create(
            document_version=self.version,
            journal_number="12",
            publication_date="28 avril 2026",
            sector="INDUSTRIE",
            sector_key="industries",
            institution="MINISTERE DE L'INDUSTRIE",
            institution_key="ministere_industrie",
            nature="Décret exécutif",
            nature_key="decret_executif",
            text_reference="26-01",
            text_date="20 avril 2026",
            title="Décret exécutif n° 26-01 relatif à l'industrie.",
            raw_text="Article 1er. Texte de test.",
            metadata_confidence=0.95,
        )
        LegalTextDomainMatch.objects.create(
            legal_text=self.legal_text,
            company_domain=self.company_domain,
            confidence=0.9,
            reason_codes=["sector_key"],
        )
        self.match = CompanyLegalTextMatch.objects.create(
            company=self.company,
            legal_text=self.legal_text,
            confidence=0.9,
            matched_domain_keys=["industry_mines"],
            reason_codes=["sector_key"],
        )
        self.other_match = CompanyLegalTextMatch.objects.create(
            company=self.other_company,
            legal_text=self.legal_text,
            confidence=0.9,
            matched_domain_keys=["healthcare_pharma"],
            reason_codes=["manual"],
        )

    def authenticate(self, user=None):
        self.client.force_authenticate(user=user or self.manager)

    def test_manager_dashboard_counts_company_data(self):
        Task.objects.create(
            company=self.company,
            legal_text=self.legal_text,
            company_match=self.match,
            assigned_to=self.collaborator,
            title="Done",
            description="Done",
            status="validated",
        )
        Task.objects.create(
            company=self.company,
            legal_text=self.legal_text,
            company_match=self.match,
            assigned_to=self.collaborator,
            title="Todo",
            description="Todo",
            status="pending",
        )
        self.match.review_required = True
        self.match.save(update_fields=["review_required"])

        self.authenticate()
        response = self.client.get(reverse("manager-dashboard"))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["tracked_legal_texts"], 1)
        self.assertEqual(response.data["critical_alerts"], 1)
        self.assertEqual(response.data["conformity"], 50)
        self.assertEqual(response.data["active_members"], 2)
        self.assertIn("latest_activity", response.data)
        self.assertTrue(response.data["latest_activity"])

    def test_manager_legal_text_feed_is_company_scoped(self):
        self.authenticate()
        response = self.client.get(reverse("manager-legal-texts"))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 1)
        self.assertEqual(response.data["results"][0]["match_id"], self.match.id)

        self.authenticate(self.other_manager)
        other_response = self.client.get(reverse("manager-legal-texts"))
        self.assertEqual(len(other_response.data["results"]), 1)
        self.assertEqual(
            other_response.data["results"][0]["match_id"], self.other_match.id
        )

    def test_manager_legal_text_filters_and_archived_status(self):
        self.match.status = "ARCHIVED"
        self.match.save(update_fields=["status"])

        self.authenticate()
        default_response = self.client.get(reverse("manager-legal-texts"))
        self.assertEqual(default_response.data["results"], [])

        archived_response = self.client.get(
            reverse("manager-legal-texts"), {"status": "ARCHIVED"}
        )
        self.assertEqual(len(archived_response.data["results"]), 1)
        self.assertEqual(archived_response.data["filters"][0]["key"], "industry_mines")

    def test_detail_marks_new_match_as_read(self):
        self.authenticate()
        response = self.client.get(
            reverse("manager-legal-text-detail", args=[self.match.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.match.refresh_from_db()
        self.assertEqual(self.match.status, "READ")

    def test_manager_cannot_access_other_company_match_detail(self):
        self.authenticate()
        response = self.client.get(
            reverse("manager-legal-text-detail", args=[self.other_match.id])
        )
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_manager_can_update_company_domains(self):
        self.authenticate()
        response = self.client.patch(
            reverse("manager-company-domains"),
            {"company_domain_ids": [self.other_domain.id], "confirm": True},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            list(self.company.company_domains.values_list("key", flat=True)),
            ["healthcare_pharma"],
        )

    def test_archive_match_hides_feed_without_deleting_legal_text(self):
        self.authenticate()
        response = self.client.patch(
            reverse("manager-legal-text-archive", args=[self.match.id]),
            {},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.match.refresh_from_db()
        self.assertEqual(self.match.status, "ARCHIVED")
        self.assertTrue(LegalTextRecord.objects.filter(id=self.legal_text.id).exists())
        feed = self.client.get(reverse("manager-legal-texts"))
        self.assertEqual(feed.data["results"], [])

    def test_task_assignment_and_validation_flow(self):
        self.authenticate()
        assign_response = self.client.post(
            reverse("manager-legal-text-assign", args=[self.match.id]),
            {
                "assigned_to": self.collaborator.id,
                "title": "Vérifier le texte",
                "description": "Lire et produire un rapport",
                "due_date": "2026-05-01",
            },
            format="json",
        )
        self.assertEqual(assign_response.status_code, status.HTTP_201_CREATED)
        task_id = assign_response.data["id"]

        report_response = self.client.patch(
            reverse("manager-task-detail", args=[task_id]),
            {"report": "Rapport prêt"},
            format="json",
        )
        self.assertEqual(report_response.status_code, status.HTTP_200_OK)
        self.assertEqual(report_response.data["status"], "completed")

        validate_response = self.client.patch(
            reverse("manager-task-detail", args=[task_id]),
            {"status": "validated"},
            format="json",
        )
        self.assertEqual(validate_response.status_code, status.HTTP_200_OK)
        self.assertEqual(validate_response.data["status"], "validated")

        reject_response = self.client.patch(
            reverse("manager-task-detail", args=[task_id]),
            {"status": "rejected", "manager_feedback": "Corriger le rapport"},
            format="json",
        )
        self.assertEqual(reject_response.status_code, status.HTTP_200_OK)
        self.assertEqual(reject_response.data["status"], "rejected")

    def test_manager_invite_revoke_and_role_constraints(self):
        self.reader.is_active = False
        self.reader.save(update_fields=["is_active"])
        self.authenticate()
        bad_response = self.client.post(
            reverse("manager-team-invite"),
            {"email": "bad@example.com", "role": "MANAGER"},
            format="json",
        )
        self.assertEqual(bad_response.status_code, status.HTTP_400_BAD_REQUEST)

        response = self.client.post(
            reverse("manager-team-invite"),
            {
                "email": "lecteur@example.com",
                "role": "LECTEUR",
                "company_domain_ids": [self.company_domain.id],
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        invitation_id = response.data["id"]

        revoke_without_confirm = self.client.patch(
            reverse("manager-invitation-revoke", args=[invitation_id]),
            {},
            format="json",
        )
        self.assertEqual(
            revoke_without_confirm.status_code, status.HTTP_400_BAD_REQUEST
        )

        revoke_response = self.client.patch(
            reverse("manager-invitation-revoke", args=[invitation_id]),
            {"confirm": True},
            format="json",
        )
        self.assertEqual(revoke_response.status_code, status.HTTP_200_OK)

    def test_manager_role_endpoint_only_allows_lecteur_analyste(self):
        self.authenticate()
        bad_response = self.client.patch(
            reverse("manager-team-role", args=[self.collaborator.id]),
            {"role": "MANAGER"},
            format="json",
        )
        self.assertEqual(bad_response.status_code, status.HTTP_400_BAD_REQUEST)

        response = self.client.patch(
            reverse("manager-team-role", args=[self.collaborator.id]),
            {"role": "LECTEUR"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.collaborator.refresh_from_db()
        self.assertEqual(self.collaborator.role, "LECTEUR")

    def test_settings_endpoint_loads_current_company_and_manager(self):
        sector = Sector.objects.create(name="Settings Sector")
        sector.default_company_domains.add(self.company_domain)
        self.company.sectors.add(sector)
        self.company.company_domains.add(self.other_domain)

        self.authenticate()
        response = self.client.get(reverse("manager-settings"))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["company"]["id"], self.company.id)
        self.assertEqual(response.data["manager"]["email"], self.manager.email)
        self.assertIn("company_domains", response.data["options"])
        option_keys = {
            domain["key"] for domain in response.data["options"]["company_domains"]
        }
        self.assertIn("industry_mines", option_keys)
        self.assertIn("healthcare_pharma", option_keys)

    def test_settings_update_company_name_domains_and_requires_confirmation(self):
        self.authenticate()
        no_confirm = self.client.patch(
            reverse("manager-settings"),
            {"company_name": "New Acme"},
            format="json",
        )
        self.assertEqual(no_confirm.status_code, status.HTTP_400_BAD_REQUEST)

        response = self.client.patch(
            reverse("manager-settings"),
            {
                "company_name": "New Acme",
                "company_domain_ids": [self.company_domain.id],
                "sector_ids": [],
                "confirm": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.company.refresh_from_db()
        self.assertEqual(self.company.name, "New Acme")

    def test_settings_email_change_requires_password_confirmation(self):
        self.authenticate()
        missing_password = self.client.patch(
            reverse("manager-settings"),
            {
                "manager_email": "new-manager@example.com",
                "confirm": True,
            },
            format="json",
        )
        self.assertEqual(missing_password.status_code, status.HTTP_400_BAD_REQUEST)

        response = self.client.patch(
            reverse("manager-settings"),
            {
                "manager_email": "new-manager@example.com",
                "current_password": "StrongPass123",
                "confirm": True,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.manager.refresh_from_db()
        self.assertEqual(self.manager.email, "new-manager@example.com")

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_free_license_max_three_active_or_pending_users_is_enforced(self):
        self.authenticate()
        response = self.client.post(
            reverse("manager-team-invite"),
            {
                "email": "limit@example.com",
                "role": "LECTEUR",
                "company_domain_ids": [self.company_domain.id],
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("Licence Gratuite", str(response.data))

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_manager_invitation_acceptance_moves_user_to_active_members(self):
        self.reader.is_active = False
        self.reader.save(update_fields=["is_active"])
        self.authenticate()
        invite_response = self.client.post(
            reverse("manager-team-invite"),
            {
                "email": "accepted@example.com",
                "full_name": "Accepted User",
                "role": "ANALYSTE",
                "company_domain_ids": [self.company_domain.id],
            },
            format="json",
        )
        self.assertEqual(invite_response.status_code, status.HTTP_201_CREATED)
        invitation = CompanyInvitation.objects.get(id=invite_response.data["id"])

        self.client.force_authenticate(user=None)
        accept_response = self.client.post(
            reverse("accept-invitation-token", args=[invitation.token]),
            {"full_name": "Accepted User", "password": "AcceptedPass123"},
            format="json",
        )
        self.assertEqual(accept_response.status_code, status.HTTP_201_CREATED)

        self.authenticate()
        team_response = self.client.get(reverse("manager-team"))
        self.assertEqual(team_response.status_code, status.HTTP_200_OK)
        self.assertIn(
            "accepted@example.com",
            [member["email"] for member in team_response.data["members"]],
        )
        self.assertNotIn(
            "accepted@example.com",
            [inv["email"] for inv in team_response.data["invitations"]],
        )

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_role_and_domain_change_only_after_acceptance(self):
        self.reader.is_active = False
        self.reader.save(update_fields=["is_active"])
        self.authenticate()
        invite_response = self.client.post(
            reverse("manager-team-invite"),
            {
                "email": "role-domain@example.com",
                "role": "LECTEUR",
                "company_domain_ids": [self.company_domain.id],
            },
            format="json",
        )
        invitation = CompanyInvitation.objects.get(id=invite_response.data["id"])

        before_accept = self.client.patch(
            reverse("manager-team-role", args=[invitation.id]),
            {"role": "ANALYSTE"},
            format="json",
        )
        self.assertEqual(before_accept.status_code, status.HTTP_404_NOT_FOUND)

        self.client.force_authenticate(user=None)
        accept_response = self.client.post(
            reverse("accept-invitation-token", args=[invitation.token]),
            {"full_name": "Role Domain", "password": "RoleDomain123"},
            format="json",
        )
        self.assertEqual(accept_response.status_code, status.HTTP_201_CREATED)
        accepted_user = User.objects.get(email="role-domain@example.com")

        self.authenticate()
        role_response = self.client.patch(
            reverse("manager-team-role", args=[accepted_user.id]),
            {"role": "ANALYSTE"},
            format="json",
        )
        self.assertEqual(role_response.status_code, status.HTTP_200_OK)
        domain_response = self.client.patch(
            reverse("manager-team-domains", args=[accepted_user.id]),
            {"company_domain_ids": [self.company_domain.id]},
            format="json",
        )
        self.assertEqual(domain_response.status_code, status.HTTP_200_OK)
        accepted_user.refresh_from_db()
        self.assertEqual(accepted_user.role, "ANALYSTE")
        self.assertEqual(accepted_user.assigned_company_domains.count(), 1)

    def test_member_profile_endpoint_returns_useful_data(self):
        Task.objects.create(
            company=self.company,
            assigned_to=self.collaborator,
            legal_text=self.legal_text,
            company_match=self.match,
            title="Profile task",
            description="Profile task",
            status="validated",
        )

        self.authenticate()
        response = self.client.get(
            reverse("manager-team-member-detail", args=[self.collaborator.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["email"], self.collaborator.email)
        self.assertEqual(response.data["status"], "Actif")
        self.assertIn("joined_at", response.data)
        self.assertEqual(response.data["task_stats"]["total_tasks"], 1)

    def test_manager_detail_hides_parser_fields_and_verified_badge_is_derived(self):
        self.match.review_required = True
        self.match.confidence = 0.1
        self.match.reason_codes = ["internal"]
        self.match.save(update_fields=["review_required", "confidence", "reason_codes"])
        self.legal_text.review_required = True
        self.legal_text.review_flags = ["needs_review"]
        self.legal_text.metadata_confidence = 0.1
        self.legal_text.save(
            update_fields=["review_required", "review_flags", "metadata_confidence"]
        )

        self.authenticate()
        response = self.client.get(
            reverse("manager-legal-text-detail", args=[self.match.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        for hidden_key in [
            "review_required",
            "review_flags",
            "confidence",
            "metadata_confidence",
            "reason_codes",
        ]:
            self.assertNotIn(hidden_key, response.data)
        self.assertFalse(response.data["is_reglo_verified"])

        self.match.review_required = False
        self.match.save(update_fields=["review_required"])
        self.legal_text.review_required = False
        self.legal_text.save(update_fields=["review_required"])
        verified_response = self.client.get(
            reverse("manager-legal-text-detail", args=[self.match.id])
        )
        self.assertTrue(verified_response.data["is_reglo_verified"])

    def test_status_and_domain_filters_compose_correctly(self):
        self.company.company_domains.add(self.other_domain)
        health_text = LegalTextRecord.objects.create(
            document_version=self.version,
            journal_number="13",
            publication_date="29 avril 2026",
            sector="SANTE",
            institution="MINISTERE DE LA SANTE",
            nature="Arrêté",
            text_reference="26-02",
            title="Arrêté relatif à la santé.",
            raw_text="Article 1er. Santé.",
        )
        CompanyLegalTextMatch.objects.create(
            company=self.company,
            legal_text=health_text,
            matched_domain_keys=["healthcare_pharma"],
            status="ARCHIVED",
            archived_at=timezone.now(),
        )

        self.authenticate()
        new_industry = self.client.get(
            reverse("manager-legal-texts"),
            {"status": "NEW", "company_domain": "industry_mines"},
        )
        self.assertEqual(len(new_industry.data["results"]), 1)
        self.assertEqual(new_industry.data["results"][0]["match_id"], self.match.id)

        archived_health = self.client.get(
            reverse("manager-legal-texts"),
            {"status": "ARCHIVED", "company_domain": "healthcare_pharma"},
        )
        self.assertEqual(len(archived_health.data["results"]), 1)
        self.assertEqual(archived_health.data["results"][0]["title"], health_text.title)

        all_health = self.client.get(
            reverse("manager-legal-texts"),
            {"status": "ALL", "company_domain": "healthcare_pharma"},
        )
        self.assertEqual(len(all_health.data["results"]), 1)

    def test_dashboard_activity_summary_returns_recent_useful_activity(self):
        invitation = CompanyInvitation.objects.create(
            company=self.company,
            email="pending@example.com",
            role="LECTEUR",
            invited_by=self.manager,
            status="PENDING",
        )
        Task.objects.create(
            company=self.company,
            assigned_to=self.collaborator,
            legal_text=self.legal_text,
            company_match=self.match,
            title="Dashboard task",
            description="Dashboard task",
            status="completed",
        )
        self.match.status = "ARCHIVED"
        self.match.archived_at = timezone.now()
        self.match.save(update_fields=["status", "archived_at"])

        self.authenticate()
        response = self.client.get(reverse("manager-dashboard"))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        activity_types = {item["type"] for item in response.data["latest_activity"]}
        self.assertIn("task", activity_types)
        self.assertIn("invitation", activity_types)
        self.assertIn("archive", activity_types)
        self.assertIn(
            "/team", [item["url"] for item in response.data["latest_activity"]]
        )
        invitation.delete()

    def test_global_search_is_scoped_to_current_company_matches(self):
        other_text = LegalTextRecord.objects.create(
            document_version=self.version,
            journal_number="99",
            publication_date="29 avril 2026",
            sector="ENERGIE",
            institution="MINISTERE DE L'ENERGIE",
            nature="Loi",
            text_reference="SECRET-99",
            title="Texte confidentiel autre societe",
            raw_text="Article 1er. Autre societe.",
        )
        CompanyLegalTextMatch.objects.create(
            company=self.other_company,
            legal_text=other_text,
            matched_domain_keys=["healthcare_pharma"],
        )

        self.authenticate()
        response = self.client.get(reverse("manager-search"), {"q": "26-01"})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 1)
        self.assertEqual(response.data["results"][0]["match_id"], self.match.id)

        secret_response = self.client.get(reverse("manager-search"), {"q": "SECRET-99"})
        self.assertEqual(secret_response.data["results"], [])

    def test_cross_company_team_and_task_access_is_denied(self):
        task = Task.objects.create(
            company=self.other_company,
            assigned_to=self.other_manager,
            legal_text=self.legal_text,
            company_match=self.other_match,
            title="Other task",
            description="Other task",
            status="pending",
        )

        self.authenticate()
        team_response = self.client.get(
            reverse("manager-team-member-detail", args=[self.other_manager.id])
        )
        task_response = self.client.patch(
            reverse("manager-task-detail", args=[task.id]),
            {"status": "validated"},
            format="json",
        )

        self.assertEqual(team_response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(task_response.status_code, status.HTTP_404_NOT_FOUND)

    def test_performance_stats_calculation_excludes_manager_and_filters_year(self):
        current_year = timezone.now().year
        Task.objects.create(
            company=self.company,
            assigned_to=self.collaborator,
            legal_text=self.legal_text,
            company_match=self.match,
            title="Validated",
            description="Validated",
            status="validated",
        )
        Task.objects.create(
            company=self.company,
            assigned_to=self.collaborator,
            legal_text=self.legal_text,
            company_match=self.match,
            title="Late",
            description="Late",
            status="pending",
            due_date=timezone.now() - timedelta(days=1),
        )
        old_task = Task.objects.create(
            company=self.company,
            assigned_to=self.collaborator,
            legal_text=self.legal_text,
            company_match=self.match,
            title="Old",
            description="Old",
            status="validated",
        )
        Task.objects.filter(id=old_task.id).update(
            created_at=timezone.now().replace(year=current_year - 1)
        )
        Task.objects.create(
            company=self.company,
            assigned_to=self.manager,
            legal_text=self.legal_text,
            company_match=self.match,
            title="Manager Task",
            description="Manager Task",
            status="validated",
        )

        self.authenticate()
        response = self.client.get(
            reverse("manager-performance"), {"year": current_year}
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["year"], current_year)
        self.assertEqual(response.data["summary"]["total_tasks"], 3)
        self.assertNotIn(
            self.manager.email,
            [item["email"] for item in response.data["collaborators"]],
        )
        collaborator_stats = next(
            item
            for item in response.data["collaborators"]
            if item["email"] == self.collaborator.email
        )
        self.assertEqual(collaborator_stats["total_tasks"], 2)
        self.assertEqual(collaborator_stats["completed_tasks"], 1)
        self.assertEqual(collaborator_stats["late_tasks"], 1)
        self.assertEqual(collaborator_stats["completion_percentage"], 50)

        previous_response = self.client.get(
            reverse("manager-performance"), {"year": current_year - 1}
        )
        previous_stats = next(
            item
            for item in previous_response.data["collaborators"]
            if item["email"] == self.collaborator.email
        )
        self.assertEqual(previous_stats["total_tasks"], 1)
