from rest_framework import serializers
from .models import Source, Document, DocumentVersion, Section
from apps.core.models import Domain
from django.db import models
from django.db.models import Q


class DomainSerializer(serializers.ModelSerializer):
    class Meta:
        model = Domain
        fields = "__all__"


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
            print(f"--- ANALYSE : Année {year}, Numéro {issue_number} ---")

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
                print(f"--- CRÉATION AUTO DU DOCUMENT : n°{issue_number} ({year}) ---")
                source, _ = Source.objects.get_or_create(name="joradp")

                # Use a more reliable URL or a specific field to prevent duplicates
                target_url = f"https://www.joradp.dz/HAR/Index.htm?year={year}&issue={issue_number}"

                # Use 'url' as the lookup because it is unique in your database
                document, created = Document.objects.get_or_create(
                    url=target_url,
                    defaults={
                        "title": f"Journal Officiel n°{issue_number} - {year}",
                        "publication_date": f"{year}-01-01",
                        "source": source,
                    },
                )

                if created:
                    print(f"Nouveau document créé : {document.title}")
                else:
                    print(f"Document existant trouvé (via URL) : {document.title}")

                validated_data["document"] = document

        # Sécurité finale
        if not validated_data.get("document"):
            raise serializers.ValidationError(
                {"document": "Impossible de lier ou créer un document parent."}
            )

        return super().create(validated_data)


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
