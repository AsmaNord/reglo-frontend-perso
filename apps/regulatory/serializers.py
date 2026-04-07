from rest_framework import serializers
from .models import Source, Document, DocumentVersion, Section
from apps.core.models import Domain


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
    class Meta:
        model = DocumentVersion
        fields = [
            "id",
            "document",
            "version_hash",
            "extracted_text",
            "extraction_method",
            "pdf_path",  # So the API can store the path if needed
            "language",
        ]
        # Pour mettre à jour le texte sans devoir renvoyer le hash ou la langue
        extra_kwargs = {
            "version_hash": {"required": False, "allow_blank": True},
            "language": {"required": False},
            "extraction_method": {"required": False},
            "document": {"required": False},  # Pour ne pas casser le DocumentSerializer
        }


class DocumentSerializer(serializers.ModelSerializer):
    # This allows the scraper to send versions along with the document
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
        # Extract the version data from the request
        versions_data = validated_data.pop("versions")
        domains_data = validated_data.pop("domains")

        # 1. Create the Document
        document = Document.objects.create(**validated_data)

        # 2. Link the Domains
        document.domains.set(domains_data)

        # 3. Create the linked Version(s)
        for version_data in versions_data:
            DocumentVersion.objects.create(document=document, **version_data)

        return document
