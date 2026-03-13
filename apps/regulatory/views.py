from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated
from .models import Source, Document
from .serializers import SourceSerializer, DocumentSerializer


class SourceViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Source.objects.all()
    serializer_class = SourceSerializer
    permission_classes = [IsAuthenticated]


class DocumentViewSet(viewsets.ReadOnlyModelViewSet):
    """
    API endpoint that allows users to view and filter laws.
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

        return queryset
