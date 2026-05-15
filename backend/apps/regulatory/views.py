from django.utils import timezone

from rest_framework import serializers, status, viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import Document, DocumentVersion, LegalTextRecord, ScraperRun, Section, Source
from apps.core.models import Domain
from apps.core.views import log_admin_activity, require_admin_response
from .scraper_service import run_manual_import, suggest_ocr_mode
from .serializers import (
    LegalTextRecordSerializer,
    SourceSerializer,
    DocumentSerializer,
    DomainSerializer,
    SectionSerializer,
    DocumentVersionSerializer,
)


class AdminScraperRunSerializer(serializers.Serializer):
    year = serializers.IntegerField(required=False, min_value=1000, max_value=9999)
    language = serializers.ChoiceField(choices=["fr", "ar"], default="fr")
    issue_number = serializers.IntegerField(
        required=False,
        allow_null=True,
        min_value=1,
        max_value=200,
        error_messages={
            "min_value": "Le numéro du journal doit être supérieur ou égal à 1.",
            "max_value": "Le numéro du journal doit être inférieur ou égal à 200.",
            "invalid": "Format de numéro non autorisé.",
        },
    )
    ocr_mode = serializers.ChoiceField(
        choices=["auto", "off", "none", "ask", "ocr(auto)", "ocr(off)"],
        required=False,
        allow_blank=True,
    )

    def validate(self, attrs):
        attrs["year"] = attrs.get("year") or timezone.localdate().year
        if len(str(attrs["year"])) != 4:
            raise serializers.ValidationError(
                {"year": "L'année doit contenir exactement 4 chiffres."}
            )
        if not attrs.get("ocr_mode"):
            attrs["ocr_mode"] = suggest_ocr_mode(attrs["year"])
        return attrs


class AdminScraperRunView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        if request.user.role != "ADMIN" and not request.user.is_staff:
            return Response(
                {"detail": "Permission refusée."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = AdminScraperRunSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        log_admin_activity(
            request.user,
            "SCRAPER_LAUNCHED",
            "Scraper lancé manuellement",
            serializer.validated_data,
        )
        result = run_manual_import(**serializer.validated_data)
        log_admin_activity(
            request.user,
            "IMPORT_COMPLETED" if result.get("status") == "success" else "IMPORT_FAILED",
            (
                f"Import terminé : {result.get('issue_code')}"
                if result.get("status") == "success"
                else f"Import à vérifier : {result.get('issue_code') or result.get('year')}"
            ),
            {
                "run_id": result.get("run_id"),
                "status": result.get("status"),
                "result": result.get("result"),
                "issue_code": result.get("issue_code"),
            },
        )
        return Response(result, status=status.HTTP_200_OK)


class AdminScraperRunListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        denied = require_admin_response(request)
        if denied:
            return denied
        runs = ScraperRun.objects.filter(mode="manual").order_by("-started_at")
        year = request.query_params.get("year")
        if year:
            runs = runs.filter(year=year)
        run_status = request.query_params.get("status")
        if run_status:
            runs = runs.filter(status=run_status)
        result = request.query_params.get("result")
        if result:
            runs = runs.filter(result=result)
        language = request.query_params.get("language")
        if language:
            runs = runs.filter(language=language)
        issue_number = request.query_params.get("issue_number")
        if issue_number:
            runs = runs.filter(issue_number=issue_number)
        mode = request.query_params.get("mode")
        if mode:
            runs = runs.filter(mode=mode)
        data = [
            {
                "id": run.id,
                "journal_year": run.year,
                "journal_number": run.issue_number,
                "issue_code": run.issue_code,
                "language": run.language,
                "mode": run.mode,
                "status": run.status,
                "result": run.result,
                "parsed_record_count": run.parsed_record_count,
                "downloaded": run.result == "downloaded",
                "already_exists": run.result == "already_exists",
                "error_type": (run.metadata or {}).get("error_type"),
                "error_message": run.error_message,
                "started_at": run.started_at,
                "finished_at": run.finished_at,
            }
            for run in runs[:200]
        ]
        return Response({"results": data})


class AdminScraperSourceListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        denied = require_admin_response(request)
        if denied:
            return denied
        sources = []
        seen_names = set()
        for source in Source.objects.order_by("name", "id"):
            normalized_name = source.name.lower()
            if normalized_name in seen_names:
                continue
            seen_names.add(normalized_name)
            last_run = ScraperRun.objects.order_by("-started_at").first()
            run_has_error = bool(
                last_run
                and last_run.status in {"failed", "unknown"}
                and last_run.result not in {"missing"}
            )
            status_label = "inactif"
            if source.is_active and run_has_error:
                status_label = "à vérifier"
            elif source.is_active:
                status_label = "actif"
            sources.append(
                {
                    "id": source.id,
                    "name": source.name.upper() if normalized_name == "joradp" else source.name,
                    "base_url": source.base_url,
                    "source_type": source.source_type,
                    "is_active": source.is_active,
                    "status": status_label,
                    "last_error": last_run.error_message if run_has_error else "",
                    "created_at": source.created_at,
                }
            )
        return Response(sources)


class AdminScraperCancelView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        denied = require_admin_response(request)
        if denied:
            return denied
        return Response(
            {
                "detail": (
                    "L'import manuel s'exécute de façon synchrone. "
                    "La fenêtre peut être fermée avant le démarrage, mais un import déjà lancé ne peut pas être interrompu sans risquer un état incomplet."
                )
            },
            status=status.HTTP_409_CONFLICT,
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


class LegalTextRecordViewSet(viewsets.ModelViewSet):
    queryset = LegalTextRecord.objects.all().order_by("-created_at")
    serializer_class = LegalTextRecordSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        queryset = super().get_queryset()

        document_version_id = self.request.query_params.get("document_version")
        if document_version_id:
            queryset = queryset.filter(document_version_id=document_version_id)

        company_id = self.request.query_params.get("company")
        if company_id:
            queryset = queryset.filter(company_matches__company_id=company_id).distinct()

        company_domain_key = self.request.query_params.get("company_domain")
        if company_domain_key:
            queryset = queryset.filter(
                domain_matches__company_domain__key=company_domain_key
            ).distinct()

        review_required = self.request.query_params.get("review_required")
        if review_required in {"true", "false"}:
            queryset = queryset.filter(review_required=review_required == "true")

        return queryset
