from rest_framework import serializers
from .models import (
    CompanyLegalTextMatch,
    Document,
    DocumentVersion,
    LegalTextDomainMatch,
    LegalTextRecord,
    Section,
    Source,
)
from apps.core.models import CompanyDomain, Domain
from apps.core.serializers import CompanySerializer
from django.db import models
from django.db.models import Q
from reglo.sources.joradp.fr_pipeline import build_records_from_issue_text
from .services import ensure_company_domains_seeded, refresh_legal_text_relevance


class DomainSerializer(serializers.ModelSerializer):
    class Meta:
        model = Domain
        fields = "__all__"


class CompanyDomainSerializer(serializers.ModelSerializer):
    class Meta:
        model = CompanyDomain
        fields = ["id", "key", "label", "description", "aliases", "is_active"]


class SectionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Section
        fields = "__all__"


class SourceSerializer(serializers.ModelSerializer):
    class Meta:
        model = Source
        fields = "__all__"


class DocumentVersionSerializer(serializers.ModelSerializer):
    year = serializers.IntegerField(write_only=True, required=False)
    issue_number = serializers.IntegerField(write_only=True, required=False)

    class Meta:
        model = DocumentVersion
        fields = [
            "id",
            "document",
            "version_hash",
            "extracted_text",
            "extraction_method",
            "pdf_path",
            "language",
            "year",
            "issue_number",
        ]
        extra_kwargs = {
            "version_hash": {"required": False, "allow_blank": True},
            "language": {"required": False},
            "extraction_method": {"required": False},
            "document": {"required": False},
        }

    def create(self, validated_data):
        year = validated_data.pop("year", None)
        issue_number = validated_data.pop("issue_number", None)
        document = validated_data.get("document")

        # --- LOGIQUE DE LIAISON ET CRÉATION AUTOMATIQUE ---
        if not document and year:
            # 1. Recherche STRICTE par année ET numéro
            document = Document.objects.filter(
                publication_date__year=year, title__icontains=f"n°{issue_number}"
            ).first()

            # 2. Si non trouvé, recherche de secours "Scraper" pour la même année
            if not document:
                document = Document.objects.filter(
                    publication_date__year=year, title__icontains="Scraper"
                ).first()

            # 3. Si toujours rien, on CRÉE le document automatiquement
            if not document:
                source, _ = Source.objects.get_or_create(
                    name="joradp",
                    defaults={
                        "base_url": "https://www.joradp.dz",
                        "source_type": "PDF",
                    },
                )

                # Use a more reliable URL or a specific field to prevent duplicates
                target_url = f"https://www.joradp.dz/HAR/Index.htm?year={year}&issue={issue_number}"

                # Use 'url' as the lookup because it is unique in your database
                document, created = Document.objects.get_or_create(
                    url=target_url,
                    defaults={
                        "title": f"Journal Officiel n°{issue_number} - {year}",
                        "publication_date": f"{year}-01-01",
                        "source": source,
                        "content_type": "PDF",
                    },
                )

                validated_data["document"] = document

        if document:
            validated_data["document"] = document

        # Sécurité finale
        if not validated_data.get("document"):
            raise serializers.ValidationError(
                {"document": "Impossible de lier ou créer un document parent."}
            )

        instance = super().create(validated_data)
        ensure_company_domains_seeded()

        # Keep parsing version-based and idempotent
        if instance.language == "fr" and not instance.legal_records.exists():
            records = build_records_from_issue_text(
                text=instance.extracted_text,
                issue_year=year,
            )

            for record in records:
                nature = record.nature or None
                if nature:
                    nature = nature[:100]
                nature_key = record.nature_key or None
                if nature_key:
                    nature_key = nature_key[:100]

                publication_date = record.journal_reference.publication_date or None
                if publication_date:
                    publication_date = publication_date[:100]

                journal_number = record.journal_reference.journal_number or None
                if journal_number:
                    journal_number = journal_number[:10]

                sector = record.sector or None
                if sector:
                    sector = sector[:255]
                sector_key = record.sector_key or None
                if sector_key:
                    sector_key = sector_key[:100]

                institution = record.institution_or_ministry or None
                if institution:
                    institution = institution[:255]
                institution_key = record.institution_key or None
                if institution_key:
                    institution_key = institution_key[:100]

                text_reference = record.text_reference or None
                if text_reference:
                    text_reference = text_reference[:255]
                text_date = record.text_date or None
                if text_date:
                    text_date = text_date[:150]

                title = record.title or None
                normalized_title = record.normalized_title or None

                legal_record = LegalTextRecord.objects.create(
                    document_version=instance,
                    source=record.source,
                    language=record.language,
                    issue_year=record.issue_year,
                    journal_number=record.journal_reference.journal_number,
                    publication_date=publication_date,
                    sector=record.sector,
                    sector_key=sector_key,
                    institution=record.institution_or_ministry,
                    institution_key=institution_key,
                    nature=record.nature,
                    nature_key=nature_key,
                    text_reference=text_reference,
                    text_date=text_date,
                    title=title,
                    normalized_title=normalized_title,
                    page_start=record.page_start,
                    page_end=record.page_end,
                    raw_text=record.raw_text,
                    keywords=record.keywords,
                )
                refresh_legal_text_relevance(legal_record)

        return instance


class DocumentSerializer(serializers.ModelSerializer):
    versions = DocumentVersionSerializer(many=True)

    class Meta:
        model = Document
        fields = [
            "id",
            "source",
            "title",
            "url",
            "publication_date",
            "content_type",
            "versions",
            "domains",
        ]

    def create(self, validated_data):
        # On garde ici la logique de création groupée (Document + Versions)
        versions_data = validated_data.pop("versions", [])
        domains_data = validated_data.pop("domains", [])

        document = Document.objects.create(**validated_data)
        document.domains.set(domains_data)

        for version_data in versions_data:
            DocumentVersion.objects.create(document=document, **version_data)

        return document


class LegalTextDomainMatchSerializer(serializers.ModelSerializer):
    company_domain = CompanyDomainSerializer(read_only=True)

    class Meta:
        model = LegalTextDomainMatch
        fields = [
            "id",
            "company_domain",
            "confidence",
            "reason_codes",
            "reason_detail",
            "is_primary",
            "created_at",
        ]


class CompanyLegalTextMatchSerializer(serializers.ModelSerializer):
    company = CompanySerializer(read_only=True)

    class Meta:
        model = CompanyLegalTextMatch
        fields = [
            "id",
            "company",
            "confidence",
            "matched_domain_keys",
            "reason_codes",
            "review_required",
            "created_at",
        ]


class LegalTextRecordSerializer(serializers.ModelSerializer):
    institution_or_ministry = serializers.CharField(
        source="institution", read_only=True
    )
    institution_or_ministry_key = serializers.CharField(
        source="institution_key", read_only=True
    )
    domain_matches = LegalTextDomainMatchSerializer(many=True, read_only=True)
    company_matches = CompanyLegalTextMatchSerializer(many=True, read_only=True)
    sections = serializers.SerializerMethodField()
    assigned_section_ids = serializers.SerializerMethodField()

    class Meta:
        model = LegalTextRecord
        fields = [
            "id",
            "document_version",
            "source",
            "language",
            "issue_year",
            "journal_number",
            "publication_date",
            "sector",
            "sector_key",
            "institution",
            "institution_key",
            "institution_or_ministry",
            "institution_or_ministry_key",
            "nature",
            "nature_key",
            "text_reference",
            "text_date",
            "title",
            "normalized_title",
            "page_start",
            "page_end",
            "raw_text",
            "keywords",
            "metadata_confidence",
            "review_required",
            "review_flags",
            "domain_matches",
            "company_matches",
            "sections",
            "assigned_section_ids",
            "created_at",
        ]
        # On rend ces champs optionnels pour le scraper
        extra_kwargs = {
            "document_version": {"required": False, "allow_null": True},
            "raw_text": {"required": False, "allow_blank": True},
        }

    def get_sections(self, obj):
        # On remonte à la version pour trouver les articles associés
        version = obj.document_version
        if version:
            # On récupère les sections de cette version triées par ordre
            sections = Section.objects.filter(version=version).order_by("order")
            return SectionSerializer(sections, many=True).data
        return []

    def get_assigned_section_ids(self, obj):
        # Import local pour éviter les imports circulaires
        from apps.alerts.models import Task

        # On cherche toutes les tâches liées à ce texte juridique
        # et on récupère uniquement les IDs des sections concernées
        return Task.objects.filter(legal_text=obj, section__isnull=False).values_list(
            "section_id", flat=True
        )
