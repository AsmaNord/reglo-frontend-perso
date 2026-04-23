from pathlib import Path

from django.test import TestCase

from apps.core.models import Company, CompanyDomain
from apps.regulatory.models import (
    CompanyLegalTextMatch,
    Document,
    DocumentVersion,
    LegalTextDomainMatch,
    LegalTextRecord,
    Source,
)
from apps.regulatory.serializers import DocumentVersionSerializer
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
