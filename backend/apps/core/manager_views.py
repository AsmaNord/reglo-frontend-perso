import re
from datetime import datetime, time

from django.contrib.auth import authenticate
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.dateparse import parse_date, parse_datetime
from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.alerts.models import Task
from apps.core.models import CompanyDomain, CompanyInvitation, Domain, Sector, User
from apps.core.serializers import (
    CompanyDomainSerializer,
    CompanyInvitationSerializer,
    DomainSerializer,
    SectorSerializer,
    company_license_payload,
)
from apps.regulatory.models import CompanyLegalTextMatch


def _require_company(user):
    if not user.is_authenticated or not user.company_id:
        return None
    return user.company


def _is_manager(user):
    return user.role == "MANAGER"


def _user_domain_keys(user) -> set[str]:
    if _is_manager(user):
        return set(user.company.company_domains.values_list("key", flat=True))
    return set(user.assigned_company_domains.values_list("key", flat=True))


def _visible_matches(user, include_archived=False):
    company = _require_company(user)
    queryset = CompanyLegalTextMatch.objects.filter(company=company)
    if not include_archived:
        queryset = queryset.exclude(status="ARCHIVED")

    # MODIFICATION : Le LECTEUR voit tout comme le MANAGER
    # L'ANALYSTE, lui, reste restreint à ses domaines assignés
    if not (_is_manager(user) or user.role == "LECTEUR"):
        keys = _user_domain_keys(user)
        if not keys:
            return queryset.none()
        domain_query = Q()
        for key in keys:
            domain_query |= Q(matched_domain_keys__contains=[key])
        queryset = queryset.filter(domain_query)

    return queryset


def _display_role(role):
    if role == "COLLABORATOR":
        return "ANALYSTE"
    return role


def _clean_legal_text_content(raw_text):
    lines = [(line or "").strip() for line in (raw_text or "").splitlines()]
    cleaned_lines = []
    previous_blank = False
    for line in lines:
        if not line:
            if not previous_blank and cleaned_lines:
                cleaned_lines.append("")
            previous_blank = True
            continue
        cleaned_lines.append(line)
        previous_blank = False
    return "\n".join(cleaned_lines).strip()


def _clean_display_text(value):
    text = (value or "").strip()
    text = re.sub(r"\.{4,}", "", text)
    text = re.sub(r"\s+([,.;:])", r"\1", text)
    text = re.sub(r"\s{2,}", " ", text)
    return text.strip()


def _match_domain_payload(match):
    key_order = {
        key: index for index, key in enumerate(match.matched_domain_keys or [])
    }
    domains = list(
        CompanyDomain.objects.filter(
            key__in=match.matched_domain_keys or [],
            is_active=True,
        )
    )
    domains.sort(key=lambda domain: key_order.get(domain.key, 999))
    return [{"key": domain.key, "label": domain.label} for domain in domains]


def _task_is_late(task):
    if not task.due_date or task.status in {"completed", "validated"}:
        return False

    # Si la date est naïve, on la rend "aware" pour la comparaison
    if timezone.is_naive(task.due_date):
        return timezone.make_aware(task.due_date) < timezone.now()

    return task.due_date < timezone.now()


def _legal_text_payload(match):
    legal_text = match.legal_text
    matched_domains = _match_domain_payload(match)
    publication_year = legal_text.issue_year
    if not publication_year and legal_text.document_version_id:
        publication_year = legal_text.document_version.document.journal_year
    clean_content = _clean_legal_text_content(legal_text.raw_text)
    return {
        "id": match.id,
        "match_id": match.id,
        "legal_text_id": legal_text.id,
        "status": match.status,
        "title": _clean_display_text(legal_text.title),
        "normalized_title": _clean_display_text(legal_text.normalized_title),
        "journal_number": legal_text.journal_number,
        "publication_date": legal_text.publication_date,
        "nature": legal_text.nature,
        "nature_key": legal_text.nature_key,
        "institution": legal_text.institution,
        "institution_key": legal_text.institution_key,
        "sector": legal_text.sector,
        "sector_key": legal_text.sector_key,
        "text_reference": legal_text.text_reference,
        "text_date": legal_text.text_date,
        "journal_year": publication_year,
        "page_start": legal_text.page_start,
        "page_end": legal_text.page_end,
        "content": clean_content,
        "raw_text": clean_content,
        "is_reglo_verified": not (match.review_required or legal_text.review_required),
        "matched_domain_keys": match.matched_domain_keys,
        "matched_domains": matched_domains,
        "created_at": match.created_at,
    }


def _task_payload(task):
    legal_text = task.legal_text
    return {
        "id": task.id,
        "title": task.title,
        "description": task.description,
        "assigned_to": task.assigned_to_id,
        "assigned_to_email": task.assigned_to.email,
        "assigned_to_name": task.assigned_to.get_full_name() or task.assigned_to.email,
        "due_date": task.due_date,
        "status": task.status,
        "report": task.report,
        "manager_feedback": task.manager_feedback,
        "is_late": _task_is_late(task),
        "legal_text_id": legal_text.id if legal_text else None,
        "legal_text_match_id": task.company_match_id,
        "legal_text_title": _clean_display_text(legal_text.title) if legal_text else "",
        "created_at": task.created_at,
    }


def _team_member_payload(user):
    tasks = Task.objects.filter(company=user.company, assigned_to=user)
    total_tasks = tasks.count()
    completed_tasks = tasks.filter(status__in=["completed", "validated"]).count()
    completion = round((completed_tasks / total_tasks) * 100) if total_tasks else 0
    return {
        "id": user.id,
        "email": user.email,
        "full_name": user.get_full_name(),
        "role": _display_role(user.role),
        "is_active": user.is_active,
        "is_pending": user.is_pending or not user.is_active,
        "status": "Actif" if user.is_active and not user.is_pending else "En attente",
        "joined_at": user.date_joined,
        "last_activity": user.last_login,
        "company_domains": CompanyDomainSerializer(
            user.assigned_company_domains.filter(is_active=True), many=True
        ).data,
        "task_stats": {
            "total_tasks": total_tasks,
            "completed_tasks": completed_tasks,
            "in_progress_tasks": tasks.filter(
                status__in=["pending", "in_progress", "rejected"]
            ).count(),
            "late_tasks": sum(1 for task in tasks if _task_is_late(task)),
            "completion_percentage": completion,
        },
    }


def _apply_legal_text_search(matches, query):
    query = (query or "").strip()
    if not query:
        return matches
    search_filter = (
        Q(legal_text__title__icontains=query)
        | Q(legal_text__normalized_title__icontains=query)
        | Q(legal_text__nature__icontains=query)
        | Q(legal_text__institution__icontains=query)
        | Q(legal_text__sector__icontains=query)
        | Q(legal_text__text_reference__icontains=query)
        | Q(legal_text__journal_number__icontains=query)
        | Q(legal_text__document_version__document__title__icontains=query)
    )
    numeric_tokens = re.findall(r"\d{1,4}", query)
    for token in numeric_tokens:
        numeric_query = int(token)
        search_filter |= Q(legal_text__issue_year=numeric_query)
        search_filter |= Q(
            legal_text__document_version__document__journal_year=numeric_query
        )
        search_filter |= Q(
            legal_text__document_version__document__journal_number=numeric_query
        )
    return matches.filter(search_filter)


def _search_result_payload(match):
    legal_text = match.legal_text
    return {
        "id": match.id,
        "match_id": match.id,
        "title": _clean_display_text(legal_text.title)
        or legal_text.normalized_title
        or "Texte réglementaire",
        "nature": legal_text.nature,
        "institution": legal_text.institution,
        "sector": legal_text.sector,
        "text_reference": legal_text.text_reference,
        "journal_number": legal_text.journal_number,
        "journal_year": legal_text.issue_year,
        "publication_date": legal_text.publication_date,
        "status": match.status,
        "matched_domains": _match_domain_payload(match),
        "url": f"/regulations/{match.id}",
    }


class ManagerDashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = _require_company(request.user)
        if not company:
            return Response(
                {"detail": "Company required."}, status=status.HTTP_403_FORBIDDEN
            )

        matches = _visible_matches(request.user)
        all_matches = _visible_matches(request.user, include_archived=True)
        tasks = Task.objects.filter(company=company)
        total_tasks = tasks.count()
        completed_tasks = tasks.filter(status="validated").count()
        conformity = (
            round((completed_tasks / total_tasks) * 100) if total_tasks else 100
        )
        late_task_count = sum(1 for task in tasks if _task_is_late(task))

        latest_activity = []
        for match in matches.select_related("legal_text").order_by("-created_at")[:5]:
            latest_activity.append(
                {
                    "type": "legal_text",
                    "title": match.legal_text.title
                    or match.legal_text.normalized_title,
                    "date": match.created_at,
                    "status": match.status,
                    "url": f"/regulations/{match.id}",
                }
            )

        for task in tasks.select_related("legal_text").order_by("-created_at")[:5]:
            latest_activity.append(
                {
                    "type": "task",
                    "title": task.title,
                    "date": task.created_at,
                    "status": task.status,
                    "url": "/tasks",
                }
            )

        for task in (
            tasks.filter(status__in=["completed", "validated"])
            .select_related("legal_text")
            .order_by("-reviewed_at", "-created_at")[:5]
        ):
            latest_activity.append(
                {
                    "type": "task",
                    "title": task.title,
                    "date": task.reviewed_at or task.created_at,
                    "status": task.status,
                    "url": "/tasks",
                }
            )

        for invitation in company.invitations.filter(status="PENDING").order_by(
            "-invited_at"
        )[:5]:
            latest_activity.append(
                {
                    "type": "invitation",
                    "title": invitation.full_name or invitation.email,
                    "date": invitation.invited_at,
                    "status": invitation.status,
                    "url": "/team",
                }
            )

        for match in (
            all_matches.filter(status__in=["READ", "ARCHIVED"])
            .select_related("legal_text")
            .order_by("-archived_at", "-created_at")[:5]
        ):
            latest_activity.append(
                {
                    "type": "archive" if match.status == "ARCHIVED" else "legal_text",
                    "title": match.legal_text.title
                    or match.legal_text.normalized_title,
                    "date": match.archived_at or match.created_at,
                    "status": match.status,
                    "url": f"/regulations/{match.id}",
                }
            )

        latest_activity = sorted(
            latest_activity,
            key=lambda item: item["date"]
            or datetime.min.replace(tzinfo=timezone.get_current_timezone()),
            reverse=True,
        )[:10]

        return Response(
            {
                "tracked_legal_texts": matches.count(),
                "critical_alerts": matches.filter(status="NEW").count()
                + late_task_count,
                "conformity": conformity,
                "active_members": company.users.filter(
                    is_active=True, role__in=["ANALYSTE", "LECTEUR", "COLLABORATOR"]
                ).count(),
                "latest_activity": latest_activity,
            }
        )


class ManagerCompanyDomainView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = _require_company(request.user)
        if not company:
            return Response(
                {"detail": "Company required."}, status=status.HTTP_403_FORBIDDEN
            )
        return Response(
            {
                "selected_company_domains": CompanyDomainSerializer(
                    company.company_domains.filter(is_active=True), many=True
                ).data,
                "available_company_domains": CompanyDomainSerializer(
                    _available_company_domains_for_company(company), many=True
                ).data,
            }
        )

    def patch(self, request):
        company = _require_company(request.user)
        if not company or not _is_manager(request.user):
            return Response(
                {"detail": "Manager company access required."},
                status=status.HTTP_403_FORBIDDEN,
            )
        domain_ids = request.data.get("company_domain_ids", [])
        if not request.data.get("confirm"):
            return Response(
                {"detail": "Confirmation required for changing company domains."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        domains = _available_company_domains_for_company(company).filter(
            id__in=domain_ids
        )
        company.company_domains.set(domains)
        return Response(
            CompanyDomainSerializer(
                company.company_domains.filter(is_active=True), many=True
            ).data
        )


class ManagerLegalTextListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = _require_company(request.user)
        if not company:
            return Response(
                {"detail": "Company required."}, status=status.HTTP_403_FORBIDDEN
            )

        status_filter = request.query_params.get("status")
        include_archived = status_filter in {"ARCHIVED", "ALL"}
        matches = _visible_matches(request.user, include_archived=include_archived)
        if status_filter and status_filter != "ALL":
            matches = matches.filter(status=status_filter)

        company_domain = request.query_params.get("company_domain")
        if company_domain:
            allowed_keys = set(
                _filter_domains_for_user(request.user).values_list("key", flat=True)
            )
            if company_domain not in allowed_keys:
                matches = matches.none()
            else:
                matches = matches.filter(matched_domain_keys__contains=[company_domain])

        journal = (request.query_params.get("journal") or "").strip()
        if journal:
            journal_match = re.search(r"(\d{4})(\d{3})$", journal)
            if journal_match:
                matches = matches.filter(
                    legal_text__issue_year=int(journal_match.group(1)),
                    legal_text__journal_number=str(int(journal_match.group(2))),
                )
            else:
                year = request.query_params.get("journal_year")
                number = request.query_params.get("journal_number")
                if year:
                    matches = matches.filter(legal_text__issue_year=year)
                if number and number.isdigit():
                    matches = matches.filter(legal_text__journal_number=str(int(number)))

        matches = _apply_legal_text_search(matches, request.query_params.get("search"))

        matches = (
            matches.select_related(
                "legal_text", "legal_text__document_version__document"
            )
            .prefetch_related("legal_text__domain_matches__company_domain")
            .order_by("-created_at")
        )
        filters = [
            {"key": domain.key, "label": domain.label}
            for domain in _filter_domains_for_user(request.user)
        ]
        return Response(
            {
                "results": [_legal_text_payload(match) for match in matches],
                "filters": filters,
                "statuses": ["ALL", "NEW", "READ", "ARCHIVED"],
            }
        )


class ManagerGlobalSearchView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = _require_company(request.user)
        if not company:
            return Response(
                {"detail": "Company required."}, status=status.HTTP_403_FORBIDDEN
            )

        query = (request.query_params.get("q") or "").strip()
        if len(query) < 2:
            return Response({"results": []})

        matches = _apply_legal_text_search(
            _visible_matches(request.user, include_archived=True),
            query,
        )
        matches = matches.select_related(
            "legal_text", "legal_text__document_version__document"
        ).order_by("-created_at")[:10]
        return Response(
            {"results": [_search_result_payload(match) for match in matches]}
        )


class ManagerLegalTextDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, match_id):
        company = _require_company(request.user)
        if not company:
            return Response(
                {"detail": "Company required."}, status=status.HTTP_403_FORBIDDEN
            )

        match = get_object_or_404(
            CompanyLegalTextMatch.objects.select_related(
                "legal_text", "legal_text__document_version__document"
            ).prefetch_related("legal_text__domain_matches__company_domain"),
            id=match_id,
            company=company,
        )
        if not _is_manager(request.user):
            keys = _user_domain_keys(request.user)
            if not keys.intersection(set(match.matched_domain_keys)):
                return Response(
                    {"detail": "Access denied."}, status=status.HTTP_403_FORBIDDEN
                )
        if match.status == "NEW":
            match.status = "READ"
            match.save(update_fields=["status"])
        payload = _legal_text_payload(match)
        payload["tasks"] = [
            _task_payload(task)
            for task in Task.objects.filter(
                company=company, company_match=match
            ).select_related("assigned_to", "legal_text")
        ]
        payload["collaborators"] = [
            _team_member_payload(user)
            for user in company.users.filter(
                is_active=True, role__in=["ANALYSTE", "LECTEUR", "COLLABORATOR"]
            ).exclude(id=request.user.id)
        ]
        return Response(payload)


class ManagerLegalTextAssignView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request, match_id):
        company = _require_company(request.user)
        if not company or not _is_manager(request.user):
            return Response(
                {"detail": "Manager company access required."},
                status=status.HTTP_403_FORBIDDEN,
            )

        match = get_object_or_404(CompanyLegalTextMatch, id=match_id, company=company)
        assigned_to = get_object_or_404(
            User,
            id=request.data.get("assigned_to"),
            company=company,
            is_active=True,
            role__in=["ANALYSTE", "LECTEUR", "COLLABORATOR"],
        )
        raw_due_date = request.data.get("due_date")
        due_date = parse_datetime(raw_due_date) if raw_due_date else None
        if raw_due_date and due_date is None:
            parsed_date = parse_date(raw_due_date)
            if parsed_date:
                due_date = timezone.make_aware(datetime.combine(parsed_date, time.min))
        if due_date and timezone.is_naive(due_date):
            due_date = timezone.make_aware(due_date)
        if raw_due_date and due_date is None:
            return Response(
                {"due_date": "Invalid due date."}, status=status.HTTP_400_BAD_REQUEST
            )

        task = Task.objects.create(
            company=company,
            legal_text=match.legal_text,
            company_match=match,
            assigned_to=assigned_to,
            title=request.data.get("title")
            or match.legal_text.title
            or "Suivi réglementaire",
            description=request.data.get("description")
            or match.legal_text.raw_text[:500],
            due_date=due_date,
            status="pending",
        )
        return Response(_task_payload(task), status=status.HTTP_201_CREATED)


class ManagerLegalTextArchiveView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, match_id):
        company = _require_company(request.user)
        if not company or not _is_manager(request.user):
            return Response(
                {"detail": "Manager company access required."},
                status=status.HTTP_403_FORBIDDEN,
            )
        match = get_object_or_404(CompanyLegalTextMatch, id=match_id, company=company)
        match.status = "ARCHIVED"
        match.archived_at = timezone.now()
        match.save(update_fields=["status", "archived_at"])
        return Response({"id": match.id, "status": match.status})


class ManagerTaskListView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = _require_company(request.user)
        if not company:
            return Response(
                {"detail": "Company required."}, status=status.HTTP_403_FORBIDDEN
            )
        tasks = Task.objects.filter(company=company)
        if not _is_manager(request.user):
            tasks = tasks.filter(assigned_to=request.user)
        tasks = tasks.select_related("assigned_to", "legal_text").order_by(
            "-created_at"
        )
        return Response([_task_payload(task) for task in tasks])


class ManagerTaskDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, task_id):
        company = _require_company(request.user)
        if not company:
            return Response(
                {"detail": "Company required."}, status=status.HTTP_403_FORBIDDEN
            )
        task = get_object_or_404(Task, id=task_id, company=company)
        if not _is_manager(request.user) and task.assigned_to_id != request.user.id:
            return Response(
                {"detail": "Access denied."}, status=status.HTTP_403_FORBIDDEN
            )

        if "status" in request.data:
            next_status = request.data["status"]
            valid_statuses = {choice[0] for choice in Task.STATUS_CHOICES}
            if next_status not in valid_statuses:
                return Response(
                    {"status": "Invalid status."}, status=status.HTTP_400_BAD_REQUEST
                )
            if next_status in {"validated", "rejected"} and not _is_manager(
                request.user
            ):
                return Response(
                    {"detail": "Manager review required."},
                    status=status.HTTP_403_FORBIDDEN,
                )
            task.status = next_status
            if next_status in {"validated", "rejected"}:
                task.reviewed_by = request.user
                task.reviewed_at = timezone.now()

        # Nouveau : permettre de réassigner le membre de l'équipe
        if "assigned_to" in request.data and _is_manager(request.user):
            task.assigned_to_id = request.data["assigned_to"]

        if "report" in request.data:
            task.report = request.data["report"]
            if task.status in {"pending", "in_progress"}:
                task.status = "completed"
        if "manager_feedback" in request.data:
            task.manager_feedback = request.data["manager_feedback"]

        task.save()
        return Response(_task_payload(task))

    def delete(self, request, task_id):
        """
        Supprime une tâche. Seul un manager de la même entreprise peut le faire.
        """
        company = _require_company(request.user)
        if not company:
            return Response(
                {"detail": "Company required."}, status=status.HTTP_403_FORBIDDEN
            )

        if not _is_manager(request.user):
            return Response(
                {"detail": "Seul un manager peut supprimer une tâche."},
                status=status.HTTP_403_FORBIDDEN,
            )

        task = get_object_or_404(Task, id=task_id, company=company)
        task.delete()

        return Response(status=status.HTTP_204_NO_CONTENT)


class ManagerTeamView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = _require_company(request.user)
        if not company or not _is_manager(request.user):
            return Response(
                {"detail": "Manager company access required."},
                status=status.HTTP_403_FORBIDDEN,
            )
        members = [
            _team_member_payload(user)
            for user in company.users.filter(
                is_active=True, role__in=["ANALYSTE", "LECTEUR", "COLLABORATOR"]
            )
            .exclude(id=request.user.id)
            .prefetch_related("assigned_company_domains")
        ]
        invitations = CompanyInvitationSerializer(
            company.invitations.filter(status="PENDING").order_by("-invited_at"),
            many=True,
        ).data
        return Response(
            {
                "members": members,
                "invitations": invitations,
                "company_domains": CompanyDomainSerializer(
                    company.company_domains.filter(is_active=True), many=True
                ).data,
                "license": company_license_payload(company),
            }
        )


class ManagerTeamMemberDetailView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request, user_id):
        company = _require_company(request.user)
        if not company or not _is_manager(request.user):
            return Response(
                {"detail": "Manager company access required."},
                status=status.HTTP_403_FORBIDDEN,
            )
        user = get_object_or_404(
            User.objects.prefetch_related("assigned_company_domains"),
            id=user_id,
            company=company,
            is_active=True,
            role__in=["ANALYSTE", "LECTEUR", "COLLABORATOR"],
        )
        return Response(_team_member_payload(user))


class ManagerTeamInviteView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        company = _require_company(request.user)
        if not company or not _is_manager(request.user):
            return Response(
                {"detail": "Manager company access required."},
                status=status.HTTP_403_FORBIDDEN,
            )

        data = request.data.copy()
        if data.get("role") not in {"LECTEUR", "ANALYSTE"}:
            return Response(
                {"role": "Only LECTEUR and ANALYSTE can be invited from manager UI."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        serializer = CompanyInvitationSerializer(
            data=data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        invitation = serializer.save()
        return Response(
            CompanyInvitationSerializer(invitation).data, status=status.HTTP_201_CREATED
        )


class ManagerTeamRoleView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, user_id):
        company = _require_company(request.user)
        if not company or not _is_manager(request.user):
            return Response(
                {"detail": "Manager company access required."},
                status=status.HTTP_403_FORBIDDEN,
            )
        user = get_object_or_404(
            User,
            id=user_id,
            company=company,
            is_active=True,
            role__in=["ANALYSTE", "LECTEUR", "COLLABORATOR"],
        )
        role = request.data.get("role")
        if role not in {"LECTEUR", "ANALYSTE"}:
            return Response(
                {"role": "Only LECTEUR and ANALYSTE are assignable here."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user.role = role
        user.save(update_fields=["role"])
        return Response(_team_member_payload(user))


class ManagerTeamDomainsView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, user_id):
        company = _require_company(request.user)
        if not company or not _is_manager(request.user):
            return Response(
                {"detail": "Manager company access required."},
                status=status.HTTP_403_FORBIDDEN,
            )
        user = get_object_or_404(
            User,
            id=user_id,
            company=company,
            is_active=True,
            role__in=["ANALYSTE", "LECTEUR", "COLLABORATOR"],
        )
        domain_ids = request.data.get("company_domain_ids", [])
        allowed_ids = set(company.company_domains.values_list("id", flat=True))
        requested_ids = set(domain_ids)
        if requested_ids - allowed_ids:
            return Response(
                {"company_domain_ids": "Assigned domains must belong to the company."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        user.assigned_company_domains.set(
            CompanyDomain.objects.filter(id__in=domain_ids, is_active=True)
        )
        return Response(_team_member_payload(user))


class ManagerTeamRevokeView(APIView):
    permission_classes = [IsAuthenticated]

    def delete(self, request, user_id):
        return self.patch(request, user_id)

    def patch(self, request, user_id):
        company = _require_company(request.user)
        if not company or not _is_manager(request.user):
            return Response(
                {"detail": "Manager company access required."},
                status=status.HTTP_403_FORBIDDEN,
            )
        user = get_object_or_404(
            User,
            id=user_id,
            company=company,
            role__in=["ANALYSTE", "LECTEUR", "COLLABORATOR"],
        )
        if not request.data.get("confirm") and request.method != "DELETE":
            return Response(
                {"detail": "Confirmation required."}, status=status.HTTP_400_BAD_REQUEST
            )
        user.is_active = False
        user.save(update_fields=["is_active"])
        return Response({"id": user.id, "is_active": user.is_active})


class ManagerInvitationRevokeView(APIView):
    permission_classes = [IsAuthenticated]

    def patch(self, request, invitation_id):
        company = _require_company(request.user)
        if not company or not _is_manager(request.user):
            return Response(
                {"detail": "Manager company access required."},
                status=status.HTTP_403_FORBIDDEN,
            )
        invitation = get_object_or_404(
            CompanyInvitation, id=invitation_id, company=company, status="PENDING"
        )
        if not request.data.get("confirm"):
            return Response(
                {"detail": "Confirmation required."}, status=status.HTTP_400_BAD_REQUEST
            )
        invitation.status = "CANCELLED"
        invitation.save(update_fields=["status"])
        return Response({"id": invitation.id, "status": invitation.status})


class ManagerPerformanceView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = _require_company(request.user)
        if not company or not _is_manager(request.user):
            return Response(
                {"detail": "Manager company access required."},
                status=status.HTTP_403_FORBIDDEN,
            )

        try:
            year = int(request.query_params.get("year") or timezone.now().year)
        except (TypeError, ValueError):
            return Response(
                {"year": "Invalid year."}, status=status.HTTP_400_BAD_REQUEST
            )

        payload = []
        users = company.users.filter(
            is_active=True, role__in=["ANALYSTE", "LECTEUR", "COLLABORATOR"]
        ).order_by("email")
        company_tasks = Task.objects.filter(company=company, created_at__year=year)
        for user in users:
            tasks = company_tasks.filter(assigned_to=user)
            total = tasks.count()
            completed = tasks.filter(status__in=["completed", "validated"]).count()
            validated = tasks.filter(status="validated").count()
            in_progress = tasks.filter(
                status__in=["pending", "in_progress", "rejected"]
            ).count()
            late = sum(1 for task in tasks if _task_is_late(task))
            completion = round((completed / total) * 100) if total else 0
            payload.append(
                {
                    "id": user.id,
                    "name": user.get_full_name() or user.email,
                    "email": user.email,
                    "avatar": (user.first_name or user.email or "?")[0].upper(),
                    "total_tasks": total,
                    "completed_tasks": completed,
                    "validated_tasks": validated,
                    "in_progress_tasks": in_progress,
                    "late_tasks": late,
                    "completion_percentage": completion,
                    "performance": completion,
                    "tasksDone": completed,
                    "tasksPending": in_progress,
                }
            )
        total_tasks = company_tasks.count()
        completed_tasks = company_tasks.filter(
            status__in=["completed", "validated"]
        ).count()
        summary = {
            "total_tasks": total_tasks,
            "completed_tasks": completed_tasks,
            "validated_tasks": company_tasks.filter(status="validated").count(),
            "in_progress_tasks": company_tasks.filter(
                status__in=["pending", "in_progress", "rejected"]
            ).count(),
            "late_tasks": sum(1 for task in company_tasks if _task_is_late(task)),
            "completion_percentage": (
                round((completed_tasks / total_tasks) * 100) if total_tasks else 0
            ),
        }
        return Response({"year": year, "summary": summary, "collaborators": payload})


def _available_company_domains_for_company(company):
    if not company.sectors.exists():
        return CompanyDomain.objects.filter(is_active=True)

    sector_domain_ids = CompanyDomain.objects.filter(
        sectors__in=company.sectors.all(), is_active=True
    ).values_list("id", flat=True)
    selected_domain_ids = company.company_domains.filter(is_active=True).values_list(
        "id", flat=True
    )
    available_ids = set(sector_domain_ids) | set(selected_domain_ids)
    if available_ids:
        return CompanyDomain.objects.filter(id__in=available_ids, is_active=True)
    return CompanyDomain.objects.filter(is_active=True)


def _filter_domains_for_user(user):
    # MODIFICATION : Le LECTEUR a accès à tous les filtres de domaine de l'entreprise
    if _is_manager(user) or user.role == "LECTEUR":
        return user.company.company_domains.filter(is_active=True).order_by("label")
    return user.assigned_company_domains.filter(is_active=True).order_by("label")


class ManagerSettingsView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        company = _require_company(request.user)
        if not company or not _is_manager(request.user):
            return Response(
                {"detail": "Manager company access required."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response(
            {
                "company": {
                    "id": company.id,
                    "name": company.name,
                    "registration_number": company.registration_number,
                    "sectors": SectorSerializer(company.sectors.all(), many=True).data,
                    "company_domains": CompanyDomainSerializer(
                        company.company_domains.filter(is_active=True), many=True
                    ).data,
                    "subscribed_domains": DomainSerializer(
                        company.subscribed_domains.all(), many=True
                    ).data,
                },
                "manager": {
                    "id": request.user.id,
                    "first_name": request.user.first_name,
                    "last_name": request.user.last_name,
                    "email": request.user.email,
                },
                "options": {
                    "sectors": SectorSerializer(
                        Sector.objects.all().order_by("name"), many=True
                    ).data,
                    "company_domains": CompanyDomainSerializer(
                        _available_company_domains_for_company(company).order_by(
                            "label"
                        ),
                        many=True,
                    ).data,
                    "subscribed_domains": DomainSerializer(
                        Domain.objects.all().order_by("name"), many=True
                    ).data,
                },
            }
        )

    def patch(self, request):
        company = _require_company(request.user)
        if not company or not _is_manager(request.user):
            return Response(
                {"detail": "Manager company access required."},
                status=status.HTTP_403_FORBIDDEN,
            )

        sensitive_fields = {
            "company_name",
            "sector_ids",
            "company_domain_ids",
            "subscribed_domain_ids",
            "manager_email",
            "registration_number",
        }
        if sensitive_fields.intersection(request.data.keys()) and not request.data.get(
            "confirm"
        ):
            return Response(
                {"detail": "Confirmation required."}, status=status.HTTP_400_BAD_REQUEST
            )

        if "manager_email" in request.data:
            email = request.data["manager_email"].strip().lower()
            if email != request.user.email.lower():
                password = request.data.get("current_password")
                authenticated = authenticate(
                    request=request,
                    username=request.user.email,
                    password=password,
                )
                if authenticated is None:
                    return Response(
                        {"current_password": "Password confirmation required."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                if (
                    User.objects.exclude(id=request.user.id)
                    .filter(email__iexact=email)
                    .exists()
                ):
                    return Response(
                        {"manager_email": "Email already used."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                request.user.email = email
                request.user.username = email

        if "manager_first_name" in request.data:
            request.user.first_name = request.data["manager_first_name"]
        if "manager_last_name" in request.data:
            request.user.last_name = request.data["manager_last_name"]
        request.user.save()

        if "company_name" in request.data:
            company.name = request.data["company_name"]
        if "registration_number" in request.data:
            company.registration_number = request.data["registration_number"]
        company.save()

        if "sector_ids" in request.data:
            company.sectors.set(
                Sector.objects.filter(id__in=request.data["sector_ids"])
            )
        if "company_domain_ids" in request.data:
            allowed = _available_company_domains_for_company(company)
            company.company_domains.set(
                allowed.filter(id__in=request.data["company_domain_ids"])
            )
        if "subscribed_domain_ids" in request.data:
            company.subscribed_domains.set(
                Domain.objects.filter(id__in=request.data["subscribed_domain_ids"])
            )

        return self.get(request)
