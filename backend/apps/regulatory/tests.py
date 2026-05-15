from pathlib import Path
from importlib import import_module
from unittest.mock import patch

from django.contrib import admin
from django.core import mail
from django.core.management import call_command
from django.test import override_settings
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from apps.alerts.models import Notification
from apps.core.models import Company, CompanyDomain, User
from apps.regulatory.models import (
    CompanyLegalTextMatch,
    Document,
    DocumentVersion,
    JoradpIssueLatest,
    LegalTextDomainMatch,
    LegalTextRecord,
    ScraperRun,
    Source,
)
from apps.regulatory.serializers import DocumentVersionSerializer
from apps.regulatory.scraper_service import run_manual_import
from apps.regulatory.services import ensure_company_domains_seeded, refresh_legal_text_relevance


SAMPLE_ISSUE_PATH = Path(
    "/home/notkossai/Projects/pfe/REGLO/backend/data/joradp/txt/fr/2020/F2020020.txt"
)


class LegalTextRelevanceTests(TestCase):
    def setUp(self):
        ensure_company_domains_seeded()
        self.source = Source.objects.create(
            name="JORADP",
            base_url="https://www.joradp.dz",
            source_type="PDF",
        )
        self.document = Document.objects.create(
            source=self.source,
            title="JO 20",
            url="https://www.joradp.dz/JO20.pdf",
            publication_date="2020-04-05",
            content_type="PDF",
        )

    def test_refresh_legal_text_relevance_creates_domain_and_company_matches(self):
        company_domain = CompanyDomain.objects.get(key="agriculture_food_fisheries")
        company = Company.objects.create(name="Blue Fish")
        company.company_domains.add(company_domain)

        version = DocumentVersion.objects.create(
            document=self.document,
            version_hash="hash-1",
            extracted_text="stub",
            extraction_method="OCR",
            language="fr",
        )
        legal_text = LegalTextRecord.objects.create(
            document_version=version,
            issue_year=2020,
            journal_number="20",
            publication_date="5 avril 2020",
            sector="PECHE",
            sector_key="peche",
            institution="MINISTERE DE LA PECHE ET DES PRODUCTIONS HALIEUTIQUES",
            institution_key="ministere_peche",
            nature="Décret exécutif",
            nature_key="decret_executif",
            text_reference="20-82",
            text_date="1er avril 2020",
            title="Décret exécutif n° 20-82 du 7 Chaâbane 1441 correspondant au 1er avril 2020 fixant les attributions du ministre de la pêche et des productions halieutiques.",
            normalized_title="decret executif 20 82 peche productions halieutiques",
            page_start=10,
            page_end=11,
            raw_text="Le Premier ministre ... ministre de la pêche et des productions halieutiques ...",
            keywords=["peche"],
        )

        refresh_legal_text_relevance(legal_text)

        self.assertEqual(
            LegalTextDomainMatch.objects.filter(legal_text=legal_text).count(), 1
        )
        domain_match = LegalTextDomainMatch.objects.get(legal_text=legal_text)
        self.assertEqual(domain_match.company_domain.key, "agriculture_food_fisheries")
        self.assertGreaterEqual(domain_match.confidence, 0.8)

        company_match = CompanyLegalTextMatch.objects.get(legal_text=legal_text)
        self.assertEqual(company_match.company, company)
        self.assertEqual(
            company_match.matched_domain_keys, ["agriculture_food_fisheries"]
        )


    def test_refresh_legal_text_relevance_marks_incomplete_metadata_for_review(self):
        version = DocumentVersion.objects.create(
            document=self.document,
            version_hash="hash-2",
            extracted_text="stub",
            extraction_method="OCR",
            language="fr",
        )
        legal_text = LegalTextRecord.objects.create(
            document_version=version,
            issue_year=2020,
            title="Décret exécutif du 27 Rajab 1441 correspondant au 22 mars 2020 mettant fin aux fonctions du directeur de la jeunesse et des sports à la wilaya de Bouira.",
            normalized_title="decret executif 27 rajab 1441 jeunesse sports bouira",
            raw_text="stub",
        )

        refresh_legal_text_relevance(legal_text)
        legal_text.refresh_from_db()

        self.assertTrue(legal_text.review_required)
        self.assertIn("missing_nature_key", legal_text.review_flags)
        self.assertIn("missing_text_date", legal_text.review_flags)

    def test_document_version_ingestion_persists_matches_from_parser(self):
        company_domain = CompanyDomain.objects.get(key="agriculture_food_fisheries")
        company = Company.objects.create(name="Blue Fish")
        company.company_domains.add(company_domain)

        sample_text = SAMPLE_ISSUE_PATH.read_text(encoding="utf-8")
        serializer = DocumentVersionSerializer(
            data={
                "document": self.document.id,
                "version_hash": "hash-3",
                "extracted_text": sample_text,
                "extraction_method": "OCR",
                "language": "fr",
                "year": 2020,
                "issue_number": 20,
            }
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)
        version = serializer.save()

        legal_text = LegalTextRecord.objects.get(
            document_version=version, text_reference="20-82"
        )
        self.assertEqual(legal_text.institution_key, "ministere_peche")
        self.assertEqual(legal_text.sector_key, "peche")
        self.assertFalse(legal_text.review_required)

        domain_match = LegalTextDomainMatch.objects.get(legal_text=legal_text)
        self.assertEqual(domain_match.company_domain.key, "agriculture_food_fisheries")

        company_match = CompanyLegalTextMatch.objects.get(legal_text=legal_text)
        self.assertEqual(company_match.company, company)

    def test_company_match_is_created_when_company_domains_are_added_after_ingestion(self):
        sample_text = SAMPLE_ISSUE_PATH.read_text(encoding="utf-8")
        serializer = DocumentVersionSerializer(
            data={
                "document": self.document.id,
                "version_hash": "hash-4",
                "extracted_text": sample_text,
                "extraction_method": "OCR",
                "language": "fr",
                "year": 2020,
                "issue_number": 20,
            }
        )
        self.assertTrue(serializer.is_valid(), serializer.errors)
        version = serializer.save()

        legal_text = LegalTextRecord.objects.get(
            document_version=version, text_reference="20-82"
        )
        self.assertEqual(
            CompanyLegalTextMatch.objects.filter(legal_text=legal_text).count(), 0
        )

        company = Company.objects.create(name="Late Fish")
        company.company_domains.add(
            CompanyDomain.objects.get(key="agriculture_food_fisheries")
        )

        company_match = CompanyLegalTextMatch.objects.get(
            company=company, legal_text=legal_text
        )
        self.assertEqual(
            company_match.matched_domain_keys, ["agriculture_food_fisheries"]
        )


class AdminScraperImportTests(TestCase):
    def setUp(self):
        self.source = Source.objects.create(
            name="joradp",
            base_url="https://www.joradp.dz",
            source_type="PDF",
        )

    def _parsed_records(self, count=12, sector_key="industry_mines"):
        return [
            {
                "source": "JORADP",
                "language": "fr",
                "issue_year": 2026,
                "journal_reference": {
                    "journal_number": "35",
                    "publication_date": "12 mai 2026",
                },
                "sector": "Industrie",
                "sector_key": sector_key,
                "institution_or_ministry": "Ministere de l'industrie",
                "institution_key": "ministere_industrie",
                "nature": "Décret exécutif",
                "nature_key": "decret_executif",
                "text_reference": f"26-{index:02d}",
                "text_date": "12 mai 2026",
                "title": f"Décret exécutif industrie mines {index}",
                "normalized_title": f"decret executif industrie mines {index}",
                "page_start": index,
                "page_end": index,
                "raw_text": "industrie mines",
                "keywords": ["industrie"],
            }
            for index in range(1, count + 1)
        ]

    def _fetch_result(self, year=2026, issue_number=35, language="fr", parsed_count=0, **overrides):
        parsed_records = self._parsed_records(parsed_count) if parsed_count else []
        return {
            "year": year,
            "issue_number": issue_number,
            "downloaded": overrides.pop("downloaded", True),
            "already_exists": False,
            "issue_status": overrides.pop("issue_status", "downloaded"),
            "url": f"https://www.joradp.dz/FTP/jo-FRANCAIS/{year}/F{year}{issue_number:03d}.pdf",
            "path": f"data/joradp/raw/fr/{year}/F{year}{issue_number:03d}.pdf",
            "text_path": f"data/joradp/txt/fr/{year}/F{year}{issue_number:03d}.txt",
            "text": "Journal text " * 200,
            "text_length": 12,
            "requires_ocr": False,
            "ocr_used": False,
            "extraction_success": True,
            "extraction_error": None,
            "download_error": None,
            "status_code": 200,
            "parsed_records": parsed_records,
            "parsed_record_count": len(parsed_records),
            "parse_error": None,
            **overrides,
        }

    def test_current_year_latest_discovery_saves_latest_issue(self):
        current_year = timezone.localdate().year
        discovery = {
            "status": "success",
            "latest_issue_number": 37,
            "lower_bound": 1,
            "upper_bound": 200,
            "checks": [],
        }

        with (
            patch(
                "apps.regulatory.scraper_service.discover_latest_issue",
                return_value=discovery,
            ),
            patch(
                "apps.regulatory.scraper_service.fetch_issue",
                return_value=self._fetch_result(current_year, 37),
            ),
        ):
            result = run_manual_import(
                year=current_year, language="fr", issue_number=None
            )

        self.assertEqual(result["issue_number"], 37)
        cursor = JoradpIssueLatest.objects.get(year=current_year, language="all")
        self.assertEqual(cursor.latest_issue_number, 37)

    def test_next_current_year_discovery_uses_saved_latest_as_lower_bound(self):
        current_year = timezone.localdate().year
        JoradpIssueLatest.objects.update_or_create(
            year=current_year,
            language="all",
            defaults={"latest_issue_number": 35, "is_complete_year": False},
        )
        discovery = {
            "status": "success",
            "latest_issue_number": 36,
            "lower_bound": 36,
            "upper_bound": 200,
            "checks": [],
        }

        with (
            patch(
                "apps.regulatory.scraper_service.discover_latest_issue",
                return_value=discovery,
            ) as discover,
            patch(
                "apps.regulatory.scraper_service.fetch_issue",
                return_value=self._fetch_result(current_year, 36),
            ),
        ):
            run_manual_import(year=current_year, language="fr", issue_number=None)

        self.assertEqual(discover.call_args.kwargs["lower_bound"], 36)

    def test_old_finalized_year_uses_stored_last_issue_number(self):
        JoradpIssueLatest.objects.update_or_create(
            year=2025,
            language="all",
            defaults={"latest_issue_number": 88, "is_complete_year": True},
        )

        with (
            patch("apps.regulatory.scraper_service.discover_latest_issue") as discover,
            patch(
                "apps.regulatory.scraper_service.fetch_issue",
                return_value=self._fetch_result(2025, 88),
            ) as fetch,
        ):
            result = run_manual_import(year=2025, language="fr", issue_number=None)

        discover.assert_not_called()
        self.assertEqual(fetch.call_args.kwargs["number"], 88)
        self.assertEqual(result["issue_number"], 88)

    def test_latest_issue_cursor_is_not_language_specific(self):
        JoradpIssueLatest.objects.update_or_create(
            year=2024,
            language="all",
            defaults={"latest_issue_number": 88, "is_complete_year": True},
        )

        with (
            patch("apps.regulatory.scraper_service.discover_latest_issue") as discover,
            patch(
                "apps.regulatory.scraper_service.fetch_issue",
                return_value=self._fetch_result(2024, 88, language="ar", parsed_count=0),
            ) as fetch,
        ):
            result = run_manual_import(year=2024, language="ar", issue_number=None)

        discover.assert_not_called()
        self.assertEqual(fetch.call_args.kwargs["number"], 88)
        self.assertEqual(result["issue_number"], 88)

    def test_exact_issue_import_does_not_run_latest_discovery(self):
        with (
            patch("apps.regulatory.scraper_service.discover_latest_issue") as discover,
            patch(
                "apps.regulatory.scraper_service.fetch_issue",
                return_value=self._fetch_result(2026, 35),
            ),
        ):
            result = run_manual_import(year=2026, language="fr", issue_number=35)

        discover.assert_not_called()
        self.assertEqual(result["issue_number"], 35)

    def test_duplicate_import_does_not_create_duplicate_document_version(self):
        document = Document.objects.create(
            source=self.source,
            title="Journal Officiel F2026035",
            url="https://www.joradp.dz/FTP/jo-FRANCAIS/2026/F2026035.pdf",
            publication_date="2026-01-01",
            content_type="PDF",
            journal_year=2026,
            journal_number=35,
        )
        DocumentVersion.objects.create(
            document=document,
            version_hash="existing",
            extracted_text="existing",
            extraction_method="scraper_direct",
            language="fr",
        )

        with patch("apps.regulatory.scraper_service.fetch_issue") as fetch:
            result = run_manual_import(year=2026, language="fr", issue_number=35)

        fetch.assert_not_called()
        self.assertEqual(result["result"], "already_exists")
        self.assertEqual(DocumentVersion.objects.filter(document=document).count(), 1)

    def test_joradp_latest_is_registered_in_admin_with_expected_columns(self):
        self.assertIn(JoradpIssueLatest, admin.site._registry)
        model_admin = admin.site._registry[JoradpIssueLatest]
        self.assertEqual(
            model_admin.list_display,
            (
                "year",
                "language",
                "latest_issue_number",
                "is_complete_year",
                "verified_at",
                "updated_at",
            ),
        )

    def test_known_fr_latest_seed_includes_1964_2002_values(self):
        migration = import_module(
            "apps.regulatory.migrations.0011_seed_known_fr_latest_1964_2002"
        )
        expected = {
            1964: 64,
            1977: 83,
            1984: 72,
            1992: 93,
            2002: 89,
        }
        for year, latest in expected.items():
            self.assertEqual(
                migration.KNOWN_LAST_ISSUES_1964_2002[year],
                latest,
            )

    def test_scraper_run_metadata_excludes_journal_text_and_records(self):
        with patch(
            "apps.regulatory.scraper_service.fetch_issue",
            return_value=self._fetch_result(parsed_count=12),
        ):
            result = run_manual_import(year=2026, language="fr", issue_number=35)

        run = ScraperRun.objects.get(id=result["run_id"])
        self.assertNotIn("text", run.metadata)
        self.assertNotIn("parsed_records", run.metadata)
        self.assertEqual(run.metadata["parsed_record_count"], 12)
        self.assertIn("ssl_verify", run.metadata)

    def test_scraper_run_display_title_states(self):
        imported = ScraperRun(
            year=2026,
            language="fr",
            issue_number=35,
            status="success",
            result="downloaded",
            parsed_record_count=12,
        )
        already_exists = ScraperRun(
            year=2026,
            language="fr",
            issue_number=35,
            status="success",
            result="already_exists",
        )
        missing = ScraperRun(
            year=2026,
            language="fr",
            issue_number=35,
            status="failed",
            result="missing",
        )
        unknown = ScraperRun(
            year=2026,
            language="fr",
            issue_number=35,
            status="unknown",
            result="unknown",
        )
        ssl_error = ScraperRun(
            year=2026,
            language="fr",
            issue_number=35,
            status="unknown",
            result="ssl_error",
        )
        parse_error = ScraperRun(
            year=2026,
            language="fr",
            issue_number=35,
            status="partial",
            result="downloaded",
            error_message="parse_error",
        )

        self.assertEqual(imported.display_title, "F2026035 — imported — 12 records")
        self.assertEqual(already_exists.display_title, "F2026035 — already exists")
        self.assertEqual(missing.display_title, "F2026035 — missing")
        self.assertEqual(unknown.display_title, "F2026035 — unknown")
        self.assertEqual(ssl_error.display_title, "F2026035 — ssl_error")
        self.assertEqual(parse_error.display_title, "F2026035 — downloaded but parse_error")

    def test_existing_version_without_legal_records_is_backfilled(self):
        document = Document.objects.create(
            source=self.source,
            title="Journal Officiel F2026035",
            url="https://www.joradp.dz/FTP/jo-FRANCAIS/2026/F2026035.pdf",
            publication_date="2026-01-01",
            content_type="PDF",
            journal_year=2026,
            journal_number=35,
        )
        DocumentVersion.objects.create(
            document=document,
            version_hash="existing-empty",
            extracted_text="existing extracted text",
            extraction_method="scraper_direct",
            language="fr",
        )

        with (
            patch("apps.regulatory.scraper_service.fetch_issue") as fetch,
            patch(
                "apps.regulatory.scraper_service.parse_issue_text",
                return_value=(self._parsed_records(12), None),
            ),
        ):
            result = run_manual_import(year=2026, language="fr", issue_number=35)

        fetch.assert_not_called()
        self.assertEqual(result["result"], "already_exists")
        self.assertEqual(result["parsed_record_count"], 12)
        self.assertEqual(LegalTextRecord.objects.count(), 12)

    def test_existing_version_with_low_record_count_is_topped_up(self):
        document = Document.objects.create(
            source=self.source,
            title="Journal Officiel F2026035",
            url="https://www.joradp.dz/FTP/jo-FRANCAIS/2026/F2026035.pdf",
            publication_date="2026-01-01",
            content_type="PDF",
            journal_year=2026,
            journal_number=35,
        )
        version = DocumentVersion.objects.create(
            document=document,
            version_hash="existing-partial",
            extracted_text="existing extracted text",
            extraction_method="scraper_direct",
            language="fr",
        )
        existing_record = LegalTextRecord.objects.create(
            document_version=version,
            source="JORADP",
            language="fr",
            issue_year=2026,
            journal_number="35",
            publication_date="12 mai 2026",
            sector="Industrie",
            sector_key="industry_mines",
            institution="Ministere de l'industrie",
            institution_key="ministere_industrie",
            nature="Décret exécutif",
            nature_key="decret_executif",
            text_reference="26-01",
            text_date="12 mai 2026",
            title="Décret exécutif industrie mines 1",
            normalized_title="decret executif industrie mines 1",
            page_start=1,
            page_end=1,
            raw_text="industrie mines",
            keywords=["industrie"],
        )

        with (
            patch("apps.regulatory.scraper_service.fetch_issue") as fetch,
            patch(
                "apps.regulatory.scraper_service.parse_issue_text",
                return_value=(self._parsed_records(12), None),
            ),
        ):
            result = run_manual_import(year=2026, language="fr", issue_number=35)

        fetch.assert_not_called()
        self.assertEqual(result["result"], "already_exists")
        self.assertEqual(result["parsed_record_count"], 12)
        self.assertTrue(LegalTextRecord.objects.filter(id=existing_record.id).exists())
        self.assertEqual(
            LegalTextRecord.objects.filter(text_reference="26-01").count(), 1
        )
        self.assertEqual(LegalTextRecord.objects.count(), 12)

    def test_management_cli_and_admin_endpoint_create_legal_records(self):
        with patch(
            "apps.regulatory.scraper_service.fetch_issue",
            return_value=self._fetch_result(issue_number=35, parsed_count=12),
        ):
            call_command("run_scraper", year=2026, language="fr", issue_number=35)
        self.assertEqual(LegalTextRecord.objects.count(), 12)

        user = User.objects.create_user(
            username="admin2",
            email="admin2@example.com",
            password="pass",
            role="ADMIN",
            is_active=True,
        )
        client = APIClient()
        client.force_authenticate(user=user)
        with patch(
            "apps.regulatory.scraper_service.fetch_issue",
            return_value=self._fetch_result(issue_number=36, parsed_count=12),
        ):
            response = client.post(
                reverse("admin-scraper-run"),
                {
                    "year": 2026,
                    "language": "fr",
                    "issue_number": 36,
                    "ocr_mode": "off",
                },
                format="json",
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["parsed_record_count"], 12)
        self.assertEqual(LegalTextRecord.objects.count(), 24)

    def test_low_parsed_count_returns_warning_not_success(self):
        with patch(
            "apps.regulatory.scraper_service.fetch_issue",
            return_value=self._fetch_result(parsed_count=4),
        ):
            result = run_manual_import(year=2026, language="fr", issue_number=35)

        self.assertEqual(result["status"], "partial")
        self.assertEqual(result["toast"]["status"], "warning")
        self.assertIn("seulement 4 textes", result["toast"]["message"])

    def test_success_requires_at_least_ten_parsed_records(self):
        with patch(
            "apps.regulatory.scraper_service.fetch_issue",
            return_value=self._fetch_result(parsed_count=10),
        ):
            result = run_manual_import(year=2026, language="fr", issue_number=35)

        self.assertEqual(result["status"], "success")
        self.assertEqual(result["toast"]["status"], "success")

    def test_404_returns_missing_error(self):
        fetch_result = self._fetch_result(
            downloaded=False,
            issue_status="missing",
            download_error="404",
            status_code=404,
        )
        with patch("apps.regulatory.scraper_service.fetch_issue", return_value=fetch_result):
            result = run_manual_import(year=2026, language="fr", issue_number=35)

        self.assertEqual(result["status"], "failed")
        self.assertEqual(result["result"], "missing")
        self.assertEqual(result["toast"]["status"], "error")

    def test_ssl_network_status_is_not_marked_missing(self):
        fetch_result = self._fetch_result(
            downloaded=False,
            issue_status="ssl_error",
            download_error="certificate verify failed",
            status_code=None,
        )
        with patch("apps.regulatory.scraper_service.fetch_issue", return_value=fetch_result):
            result = run_manual_import(year=2026, language="fr", issue_number=35)

        self.assertEqual(result["status"], "unknown")
        self.assertEqual(result["result"], "ssl_error")
        self.assertEqual(result["toast"]["status"], "network")
        self.assertNotEqual(result["result"], "missing")

    def test_toast_payload_contains_icon_message_progress_and_metadata(self):
        with patch(
            "apps.regulatory.scraper_service.fetch_issue",
            return_value=self._fetch_result(parsed_count=12),
        ):
            result = run_manual_import(year=2026, language="fr", issue_number=35)

        toast = result["toast"]
        self.assertEqual(toast["icon"], "success")
        self.assertEqual(toast["auto_dismiss_ms"], 6000)
        self.assertEqual(toast["progress_ms"], 6000)
        self.assertIn("F2026035", toast["message"])
        self.assertEqual(toast["metadata"]["year"], 2026)

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_successful_import_creates_manager_and_scoped_collaborator_notifications_and_emails(self):
        ensure_company_domains_seeded()
        industry = CompanyDomain.objects.get(key="industry_mines")
        finance = CompanyDomain.objects.get(key="finance_tax_audit")
        company = Company.objects.create(name="Industrial Co")
        company.company_domains.add(industry)
        manager = User.objects.create_user(
            username="manager",
            email="manager@example.com",
            password="pass",
            role="MANAGER",
            company=company,
        )
        analyst = User.objects.create_user(
            username="analyst",
            email="analyst@example.com",
            password="pass",
            role="ANALYSTE",
            company=company,
        )
        analyst.assigned_company_domains.add(industry)
        reader = User.objects.create_user(
            username="reader",
            email="reader@example.com",
            password="pass",
            role="LECTEUR",
            company=company,
        )
        reader.assigned_company_domains.add(finance)

        with patch(
            "apps.regulatory.scraper_service.fetch_issue",
            return_value=self._fetch_result(parsed_count=12),
        ):
            run_manual_import(year=2026, language="fr", issue_number=35)

        manager_notification = Notification.objects.get(user=manager)
        self.assertEqual(manager_notification.notification_type, "NEW_JOURNAL")
        self.assertIn("highlight_legal_text_ids", manager_notification.metadata)
        self.assertFalse(hasattr(manager_notification, "target_url"))
        self.assertEqual(
            manager_notification.metadata["company_relevant_legal_texts"], 12
        )
        self.assertEqual(Notification.objects.filter(user=analyst).count(), 1)
        self.assertEqual(Notification.objects.filter(user=reader).count(), 0)
        self.assertEqual(len(mail.outbox), 2)
        self.assertIn("Textes pertinents pour votre entreprise : 12", mail.outbox[0].body)
        self.assertIn("12 textes", mail.outbox[1].body)

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_no_company_domain_match_creates_neutral_manager_notification(self):
        ensure_company_domains_seeded()
        finance = CompanyDomain.objects.get(key="finance_tax_audit")
        company = Company.objects.create(name="Finance Co")
        company.company_domains.add(finance)
        manager = User.objects.create_user(
            username="manager3",
            email="manager3@example.com",
            password="pass",
            role="MANAGER",
            company=company,
        )

        with patch(
            "apps.regulatory.scraper_service.fetch_issue",
            return_value=self._fetch_result(parsed_count=12),
        ):
            run_manual_import(year=2026, language="fr", issue_number=35)

        notification = Notification.objects.get(user=manager)
        self.assertEqual(notification.notification_type, "IMPORT_SUCCESS")
        self.assertIn("aucun texte", notification.message)

    @override_settings(EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend")
    def test_email_failure_does_not_fail_import(self):
        company = Company.objects.create(name="Email Failure Co")
        manager = User.objects.create_user(
            username="manager4",
            email="manager4@example.com",
            password="pass",
            role="MANAGER",
            company=company,
        )
        with (
            patch(
                "apps.regulatory.scraper_service.fetch_issue",
                return_value=self._fetch_result(parsed_count=12),
            ),
            patch(
                "apps.regulatory.scraper_service.send_mail",
                side_effect=RuntimeError("smtp down"),
            ),
        ):
            result = run_manual_import(year=2026, language="fr", issue_number=35)

        self.assertEqual(result["status"], "success")
        self.assertTrue(Notification.objects.filter(user=manager).exists())

    def test_admin_endpoint_returns_useful_status_metadata(self):
        user = User.objects.create_user(
            username="admin",
            email="admin@example.com",
            password="pass",
            role="ADMIN",
            is_active=True,
        )
        client = APIClient()
        client.force_authenticate(user=user)

        with patch(
            "apps.regulatory.views.run_manual_import",
            return_value={
                "run_id": 1,
                "status": "success",
                "result": "already_exists",
                "year": 2026,
                "language": "fr",
                "issue_number": 35,
                "issue_code": "F2026035",
                "ocr_mode": "off",
                "mode": "manual",
                "downloaded": False,
                "already_exists": True,
                "parsed_record_count": 12,
                "document_id": 10,
                "document_version_id": 11,
                "error_message": None,
                "discovered_latest_issue_number": None,
                "metadata": {},
            },
        ):
            response = client.post(
                reverse("admin-scraper-run"),
                {
                    "year": 2026,
                    "language": "fr",
                    "issue_number": 35,
                    "ocr_mode": "off",
                },
                format="json",
            )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.data["status"], "success")
        self.assertEqual(response.data["result"], "already_exists")
        self.assertEqual(response.data["issue_code"], "F2026035")
        self.assertEqual(response.data["parsed_record_count"], 12)

    def test_admin_scraper_run_filters_compose(self):
        user = User.objects.create_user(
            username="admin-filter",
            email="admin-filter@example.com",
            password="pass",
            role="ADMIN",
            is_active=True,
        )
        ScraperRun.objects.create(
            year=2026,
            language="fr",
            issue_number=35,
            mode="manual",
            status="success",
            result="downloaded",
            parsed_record_count=12,
        )
        ScraperRun.objects.create(
            year=2025,
            language="ar",
            issue_number=88,
            mode="automatic",
            status="failed",
            result="network_error",
        )
        client = APIClient()
        client.force_authenticate(user=user)

        response = client.get(
            reverse("admin-scraper-runs"),
            {
                "year": "2026",
                "status": "success",
                "language": "fr",
                "issue_number": "35",
                "mode": "manual",
            },
        )

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data["results"]), 1)
        self.assertEqual(response.data["results"][0]["journal_number"], 35)

    def test_admin_scraper_sources_returns_clear_joradp_state(self):
        user = User.objects.create_user(
            username="admin-source",
            email="admin-source@example.com",
            password="pass",
            role="ADMIN",
            is_active=True,
        )
        Source.objects.create(
            name="JORADP",
            base_url="https://www.joradp.dz",
            source_type="PDF",
        )
        Source.objects.create(
            name="joradp",
            base_url="https://www.joradp.dz",
            source_type="PDF",
        )
        ScraperRun.objects.create(
            year=2026,
            language="fr",
            issue_number=35,
            mode="manual",
            status="unknown",
            result="ssl_error",
            error_message="Erreur SSL",
        )
        client = APIClient()
        client.force_authenticate(user=user)

        response = client.get(reverse("admin-scraper-sources"))

        self.assertEqual(response.status_code, 200)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["name"], "JORADP")
        self.assertEqual(response.data[0]["status"], "à vérifier")
        self.assertEqual(response.data[0]["last_error"], "Erreur SSL")
