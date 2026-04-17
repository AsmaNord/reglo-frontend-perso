from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from .models import Source, Document, Section, DocumentVersion
from apps.core.models import Domain
from .serializers import (
    SourceSerializer,
    DocumentSerializer,
    DomainSerializer,
    SectionSerializer,
    DocumentVersionSerializer,
)


class SourceViewSet(viewsets.ModelViewSet):
    """
    API endpoint for sources (e.g., JORADP).
    """

    queryset = Source.objects.all()
    serializer_class = SourceSerializer
    permission_classes = [IsAuthenticated]


class DocumentViewSet(viewsets.ModelViewSet):
    """
    API endpoint that allows users to view, filter, and create laws.
    """

    queryset = Document.objects.all().order_by("-publication_date")
    serializer_class = DocumentSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = super().get_queryset()

        # Filter by language (searches within the related versions)
        lang = self.request.query_params.get("lang")
        if lang:
            queryset = queryset.filter(versions__language=lang).distinct()

        # Filter by domain ID
        domain_id = self.request.query_params.get("domain")
        if domain_id:
            queryset = queryset.filter(domains__id=domain_id).distinct()

        return queryset


class DomainViewSet(viewsets.ModelViewSet):
    """
    API endpoint for regulatory domains (Environment, Finance, etc.).
    """

    queryset = Domain.objects.all()
    serializer_class = DomainSerializer
    permission_classes = [IsAuthenticated]


class SectionViewSet(viewsets.ModelViewSet):
    """
    API endpoint for law sections/articles.
    """

    queryset = Section.objects.all()
    serializer_class = SectionSerializer
    permission_classes = [IsAuthenticated]


class DocumentVersionViewSet(viewsets.ModelViewSet):
    """
    API endpoint pour mettre à jour les versions de documents (le texte extrait).
    """

    queryset = DocumentVersion.objects.all()
    serializer_class = DocumentVersionSerializer
    permission_classes = [IsAuthenticated]
