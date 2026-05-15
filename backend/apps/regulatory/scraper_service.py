from __future__ import annotations

import hashlib
import logging
from collections import Counter
from datetime import date
from pathlib import Path
from typing import Any

from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from reglo.sources.joradp.service import (
    discover_latest_issue,
    fetch_issue,
    generate_url,
    parse_issue_text,
)

from apps.alerts.models import Notification
from apps.core.models import User

from .models import (
    Document,
    DocumentVersion,
    JoradpIssueLatest,
    LegalTextRecord,
    ScraperRun,
    Source,
)
from .services import refresh_legal_text_relevance


LOGGER = logging.getLogger(__name__)
MIN_SUCCESS_PARSED_RECORDS = 10
TOAST_DURATION_MS = 6000
MAX_LATEST_ISSUE = 200
NETWORK_STATUSES = {"ssl_error", "timeout", "network_error", "server_error", "unknown"}


def suggest_ocr_mode(year: int) -> str:
    if 1964 <= year <= 2002:
        return "auto"
    return "off"


def _normalize_ocr_mode(value: str | None) -> str:
    mode = (value or "auto").strip().lower()
    if mode in {"off", "none", "false", "no"}:
        return "none"
    if mode == "ocr(off)":
        return "none"
    if mode in {"auto", "ocr(auto)"}:
        return "auto"
    if mode == "ask":
        return "ask"
    return "auto"


def _public_ocr_mode(value: str | None) -> str:
    return "off" if _normalize_ocr_mode(value) == "none" else _normalize_ocr_mode(value)


def _issue_code(year: int, issue_number: int, language: str) -> str:
    prefix = "F" if language == "fr" else "A"
    return f"{prefix}{year}{issue_number:03d}"


def _source() -> Source:
    source = Source.objects.filter(name__iexact="joradp").order_by("id").first()
    if source:
        return source

    source = Source.objects.create(
        name="joradp",
        base_url="https://www.joradp.dz",
        source_type="PDF",
    )
    return source


def _find_existing_document_version(
    *, year: int, issue_number: int, language: str, url: str
) -> tuple[Document | None, DocumentVersion | None]:
    document = (
        Document.objects.filter(
            Q(url=url) | Q(journal_year=year, journal_number=issue_number)
        )
        .prefetch_related("versions")
        .first()
    )
    if not document:
        return None, None

    version = document.versions.filter(language=language).order_by("id").first()
    return document, version


def _version_hash(*, year: int, issue_number: int, language: str, text: str) -> str:
    payload = f"{language}:{year}:{issue_number}:{text}".encode("utf-8")
    return hashlib.sha256(payload).hexdigest()


def _trunc(value: Any, length: int) -> str | None:
    if value is None:
        return None
    value = str(value)
    return value[:length]


def _record_value(record: dict, key: str) -> Any:
    return record.get(key)


def _journal_value(record: dict, key: str) -> Any:
    journal_reference = record.get("journal_reference") or {}
    return journal_reference.get(key)


def _identity_value(value: Any) -> str:
    return str(value or "").strip().lower()


def _record_identity_from_values(
    *, text_reference: Any, normalized_title: Any, title: Any, page_start: Any
) -> tuple[str, str, str]:
    return (
        _identity_value(text_reference),
        _identity_value(normalized_title or title),
        _identity_value(page_start),
    )


def _parsed_record_identity(record: dict) -> tuple[str, str, str]:
    return _record_identity_from_values(
        text_reference=_record_value(record, "text_reference"),
        normalized_title=_record_value(record, "normalized_title"),
        title=_record_value(record, "title"),
        page_start=_record_value(record, "page_start"),
    )


def _existing_record_identities(version: DocumentVersion) -> set[tuple[str, str, str]]:
    return {
        _record_identity_from_values(
            text_reference=record.text_reference,
            normalized_title=record.normalized_title,
            title=record.title,
            page_start=record.page_start,
        )
        for record in version.legal_records.only(
            "text_reference", "normalized_title", "title", "page_start"
        )
    }


def _parse_records_for_version(
    *, version: DocumentVersion, year: int, language: str
) -> tuple[list[dict], str | None]:
    return parse_issue_text(version.extracted_text or "", year, language)


def _create_legal_records(
    *, version: DocumentVersion, parsed_records: list[dict]
) -> int:
    if version.language != "fr":
        return version.legal_records.count()

    existing_identities = _existing_record_identities(version)
    for record in parsed_records:
        record_identity = _parsed_record_identity(record)
        if record_identity in existing_identities:
            continue

        legal_record = LegalTextRecord.objects.create(
            document_version=version,
            source=_trunc(_record_value(record, "source") or "JORADP", 50) or "JORADP",
            language=_trunc(_record_value(record, "language") or "fr", 5) or "fr",
            issue_year=_record_value(record, "issue_year"),
            journal_number=_trunc(_journal_value(record, "journal_number"), 10),
            publication_date=_trunc(_journal_value(record, "publication_date"), 100),
            sector=_trunc(_record_value(record, "sector"), 255),
            sector_key=_trunc(_record_value(record, "sector_key"), 100),
            institution=_trunc(_record_value(record, "institution_or_ministry"), 255),
            institution_key=_trunc(_record_value(record, "institution_key"), 100),
            nature=_trunc(_record_value(record, "nature"), 100),
            nature_key=_trunc(_record_value(record, "nature_key"), 100),
            text_reference=_trunc(_record_value(record, "text_reference"), 255),
            text_date=_trunc(_record_value(record, "text_date"), 150),
            title=_record_value(record, "title"),
            normalized_title=_record_value(record, "normalized_title"),
            page_start=_record_value(record, "page_start"),
            page_end=_record_value(record, "page_end"),
            raw_text=_record_value(record, "raw_text") or "",
            keywords=_record_value(record, "keywords") or [],
        )
        refresh_legal_text_relevance(legal_record)
        existing_identities.add(record_identity)

    return version.legal_records.count()


def _ensure_legal_records_for_version(
    *, version: DocumentVersion, year: int, language: str
) -> tuple[int, str | None]:
    if language != "fr":
        return version.legal_records.count(), None
    existing_count = version.legal_records.count()
    if existing_count >= MIN_SUCCESS_PARSED_RECORDS:
        return existing_count, None

    parsed_records, parse_error = _parse_records_for_version(
        version=version,
        year=year,
        language=language,
    )
    total_count = _create_legal_records(version=version, parsed_records=parsed_records)
    return total_count, parse_error


def _create_document_version_from_fetch(
    *, year: int, issue_number: int, language: str, result: dict
) -> tuple[Document, DocumentVersion, int, str | None]:
    url = result.get("url") or generate_url(year, issue_number, language)
    source = _source()
    text = result.get("text") or ""

    with transaction.atomic():
        document, _ = Document.objects.get_or_create(
            url=url,
            defaults={
                "source": source,
                "title": f"Journal Officiel {_issue_code(year, issue_number, language)}",
                "publication_date": date(year, 1, 1),
                "content_type": "PDF",
                "journal_year": year,
                "journal_number": issue_number,
            },
        )

        changed_fields = []
        if document.journal_year != year:
            document.journal_year = year
            changed_fields.append("journal_year")
        if document.journal_number != issue_number:
            document.journal_number = issue_number
            changed_fields.append("journal_number")
        if changed_fields:
            document.save(update_fields=changed_fields)

        existing_version = document.versions.filter(language=language).first()
        if existing_version:
            parsed_count, parse_error = _ensure_legal_records_for_version(
                version=existing_version,
                year=year,
                language=language,
            )
            return document, existing_version, parsed_count, parse_error

        extraction_method = "scraper_ocr" if result.get("ocr_used") else "scraper_direct"
        version = DocumentVersion.objects.create(
            document=document,
            version_hash=_version_hash(
                year=year,
                issue_number=issue_number,
                language=language,
                text=text,
            ),
            extracted_text=text,
            extraction_method=extraction_method,
            pdf_path=result.get("path"),
            language=language,
        )

        parsed_count = _create_legal_records(
            version=version,
            parsed_records=result.get("parsed_records") or [],
        )
        return document, version, parsed_count, result.get("parse_error")


def _complete_run(run: ScraperRun, **fields) -> ScraperRun:
    for key, value in fields.items():
        setattr(run, key, value)
    run.finished_at = timezone.now()
    run.save(
        update_fields=[
            "issue_number",
            "finished_at",
            "status",
            "result",
            "document",
            "document_version",
            "parsed_record_count",
            "discovered_latest_issue_number",
            "error_message",
            "metadata",
        ]
    )
    return run


def _error_type(result: dict | None, fallback: str | None = None) -> str | None:
    if result:
        issue_status = result.get("issue_status")
        if issue_status and issue_status not in {"downloaded", "already_exists"}:
            return issue_status
        if result.get("parse_error"):
            return "parse_error"
        if result.get("extraction_error"):
            return "extraction_error"
        if result.get("download_error"):
            return "download_error"
    return fallback


def _technical_metadata(
    *,
    fetch_result: dict | None = None,
    discovery: dict | None = None,
    ocr_mode: str | None = None,
    parsed_record_count: int | None = None,
    parse_error: str | None = None,
    error_type: str | None = None,
) -> dict:
    metadata = {
        "discovered_latest": (
            discovery.get("latest_issue_number") if discovery else None
        ),
        "discovery_status": discovery.get("status") if discovery else None,
        "ssl_verify": settings.JORADP_VERIFY_SSL,
        "ocr_mode": _public_ocr_mode(ocr_mode),
        "downloaded": bool(fetch_result.get("downloaded")) if fetch_result else False,
        "already_exists": (
            bool(fetch_result.get("already_exists")) if fetch_result else False
        ),
        "parsed_record_count": parsed_record_count if parsed_record_count is not None else (
            fetch_result.get("parsed_record_count") if fetch_result else None
        ),
        "parse_error": parse_error or (fetch_result.get("parse_error") if fetch_result else None),
        "status_code": fetch_result.get("status_code") if fetch_result else None,
        "error_type": error_type or _error_type(fetch_result),
    }
    return {key: value for key, value in metadata.items() if value is not None}


def _classify_completed_import(
    *, parsed_count: int, parse_error: str | None, extraction_error: str | None
) -> tuple[str, str]:
    if parse_error or extraction_error or parsed_count < MIN_SUCCESS_PARSED_RECORDS:
        return "partial", "warning"
    return "success", "success"


def _toast_status(run: ScraperRun) -> str:
    if run.result in NETWORK_STATUSES or run.status == "unknown":
        return "network"
    if run.status == "success":
        return "success"
    if run.status == "partial":
        return "warning"
    return "error"


def _toast_icon(status_value: str) -> str:
    return {
        "success": "success",
        "warning": "warning",
        "error": "error",
        "network": "network",
    }.get(status_value, "warning")


def _toast_message(run: ScraperRun) -> str:
    issue_code = run.issue_code
    count = run.parsed_record_count or 0
    if run.status == "success" and run.result == "downloaded":
        return f"Journal {issue_code} importé avec succès — {count} textes réglementaires analysés."
    if run.status == "success" and run.result == "already_exists":
        return f"Journal {issue_code} déjà présent — {count} textes réglementaires analysés."
    if run.status == "partial" and run.result in {"downloaded", "already_exists"}:
        return (
            f"Journal {issue_code} téléchargé, mais seulement {count} textes ont été analysés. "
            "Une vérification est nécessaire."
        )
    if run.result == "missing":
        return f"Le journal {issue_code} est introuvable."
    if run.result in NETWORK_STATUSES or run.status == "unknown":
        return (
            f"Impossible de vérifier ou télécharger {issue_code} à cause d'une erreur réseau ou SSL. "
            "Il n'a pas été marqué comme manquant."
        )
    return run.error_message or f"L'import du journal {issue_code} a échoué."


def _toast_payload(run: ScraperRun) -> dict:
    status_value = _toast_status(run)
    return {
        "status": status_value,
        "icon": _toast_icon(status_value),
        "message": _toast_message(run),
        "auto_dismiss_ms": TOAST_DURATION_MS,
        "progress_ms": TOAST_DURATION_MS,
        "metadata": {
            "year": run.year,
            "issue_number": run.issue_number,
            "language": run.language,
            "status": run.status,
            "result": run.result,
            "parsed_record_count": run.parsed_record_count or 0,
            "error_message": run.error_message or None,
        },
    }


def _response_from_run(run: ScraperRun) -> dict:
    document = run.document
    version = run.document_version
    issue_number = run.issue_number
    issue_code = _issue_code(run.year, issue_number, run.language) if issue_number else None
    return {
        "run_id": run.id,
        "status": run.status,
        "result": run.result,
        "year": run.year,
        "language": run.language,
        "issue_number": issue_number,
        "issue_code": issue_code,
        "ocr_mode": _public_ocr_mode(run.ocr_mode),
        "mode": run.mode,
        "downloaded": run.result == "downloaded",
        "already_exists": run.result == "already_exists",
        "parsed_record_count": run.parsed_record_count or 0,
        "document_id": document.id if document else None,
        "document_version_id": version.id if version else None,
        "error_message": run.error_message or None,
        "discovered_latest_issue_number": run.discovered_latest_issue_number,
        "metadata": run.metadata,
        "toast": _toast_payload(run),
    }


def _discover_issue_number(year: int, language: str) -> tuple[int | None, dict]:
    cursor_language = "all"
    cursor = JoradpIssueLatest.objects.filter(year=year, language=cursor_language).first()
    if not cursor:
        cursor = JoradpIssueLatest.objects.filter(year=year).order_by("id").first()
    current_year = timezone.localdate().year

    if cursor and cursor.is_complete_year and cursor.latest_issue_number:
        return cursor.latest_issue_number, {
            "status": "success",
            "source": "stored_complete_year",
            "latest_issue_number": cursor.latest_issue_number,
            "lower_bound": cursor.latest_issue_number,
            "upper_bound": cursor.latest_issue_number,
        }

    saved_latest = cursor.latest_issue_number if cursor and cursor.latest_issue_number else None
    lower_bound = (saved_latest + 1) if year == current_year and saved_latest else 1
    discovery = discover_latest_issue(
        year=year,
        language=language,
        lower_bound=lower_bound,
        upper_bound=MAX_LATEST_ISSUE,
        delay=0,
    )

    discovered_latest = discovery.get("latest_issue_number")
    if discovery.get("status") != "success":
        discovery["source"] = "binary_search"
        discovery["saved_latest_issue_number"] = saved_latest
        return None, discovery

    if discovered_latest:
        cursor, _ = JoradpIssueLatest.objects.get_or_create(
            year=year,
            language=cursor_language,
        )
        if not cursor.latest_issue_number or discovered_latest > cursor.latest_issue_number:
            cursor.latest_issue_number = discovered_latest
        cursor.verified_at = timezone.now()
        cursor.save(update_fields=["latest_issue_number", "verified_at", "updated_at"])

    discovery["source"] = "binary_search"
    discovery["saved_latest_issue_number"] = saved_latest
    return discovered_latest, discovery


def _domain_counts_for_records(version: DocumentVersion) -> Counter:
    counts: Counter = Counter()
    matches = (
        version.legal_records.filter(domain_matches__isnull=False)
        .values_list("domain_matches__company_domain__key", flat=True)
    )
    for key in matches:
        if key:
            counts[key] += 1
    return counts


def _send_import_email(
    *, subject: str, message: str, recipient_list: list[str]
) -> None:
    if not recipient_list:
        return
    try:
        send_mail(
            subject,
            message,
            settings.DEFAULT_FROM_EMAIL,
            recipient_list,
            fail_silently=False,
        )
    except Exception as exc:
        LOGGER.warning("JORADP import email notification failed: %s", exc)


def _notify_successful_import(
    *, run: ScraperRun, version: DocumentVersion
) -> None:
    if run.result != "downloaded" or (run.parsed_record_count or 0) < MIN_SUCCESS_PARSED_RECORDS:
        return

    issue_code = run.issue_code
    total_count = run.parsed_record_count or 0
    domain_counts = _domain_counts_for_records(version)
    detected_domains = sorted(domain_counts)
    veille_path = f"/regulations?journal={issue_code}"

    managers = User.objects.filter(role="MANAGER", company__isnull=False).select_related(
        "company"
    )
    for manager in managers:
        company = manager.company
        company_domain_keys = set(company.company_domains.values_list("key", flat=True))
        relevant_keys = sorted(company_domain_keys.intersection(detected_domains))
        relevant_count = (
            version.legal_records.filter(
                company_matches__company=company,
            )
            .distinct()
            .count()
        )
        relevant_legal_text_ids = list(
            version.legal_records.filter(company_matches__company=company)
            .distinct()
            .values_list("id", flat=True)
        )
        relevant_match_ids = list(
            version.legal_records.filter(company_matches__company=company)
            .distinct()
            .values_list("company_matches__id", flat=True)
        )
        review_count = (
            version.legal_records.filter(
                company_matches__company=company,
                review_required=True,
            )
            .distinct()
            .count()
        )
        per_domain = {
            key: domain_counts[key]
            for key in relevant_keys
        }

        if relevant_count:
            notification_type = "NEW_JOURNAL"
            message = (
                f"Le journal {issue_code} est disponible avec {total_count} textes analysés. "
                f"{relevant_count} texte(s) correspondent aux domaines de votre entreprise."
            )
        else:
            notification_type = "IMPORT_SUCCESS"
            message = (
                f"Le journal {issue_code} a été importé, mais aucun texte ne semble concerner les domaines de votre entreprise."
            )

        Notification.objects.create(
            user=manager,
            company=company,
            title=f"Nouveau Journal Officiel {issue_code}",
            notification_type=notification_type,
            message=message,
            metadata={
                "journal_year": run.year,
                "journal_number": run.issue_number,
                "issue_code": issue_code,
                "route_name": "veille_reglementaire",
                "route_path": veille_path,
                "highlight_legal_text_ids": relevant_legal_text_ids,
                "highlight_match_ids": [item for item in relevant_match_ids if item],
                "total_parsed_legal_texts": total_count,
                "detected_domains": detected_domains,
                "company_relevant_legal_texts": relevant_count,
                "review_count": review_count,
                "urgent_count": 0,
                "critical_count": 0,
                "count_per_domain": per_domain,
            },
        )

        domain_summary = ", ".join(f"{key}: {value}" for key, value in per_domain.items())
        _send_import_email(
            subject=f"Nouveau Journal Officiel importé : {issue_code}",
            message=(
                f"Le journal {issue_code} ({run.year}/{run.issue_number}) a été importé.\n"
                f"Textes analysés : {total_count}\n"
                f"Textes pertinents pour votre entreprise : {relevant_count}\n"
                f"À vérifier : {review_count}\n"
                f"Répartition par domaine : {domain_summary or 'aucun'}\n"
                f"Ouvrir la Veille Réglementaire : {settings.FRONTEND_URL}{veille_path}&highlight={','.join(map(str, relevant_legal_text_ids))}"
            ),
            recipient_list=[manager.email],
        )

    collaborators = (
        User.objects.filter(
            role__in=["LECTEUR", "ANALYSTE"],
            company__isnull=False,
            assigned_company_domains__isnull=False,
        )
        .select_related("company")
        .prefetch_related("assigned_company_domains")
        .distinct()
    )
    for collaborator in collaborators:
        assigned_keys = set(
            collaborator.assigned_company_domains.values_list("key", flat=True)
        )
        matching_keys = sorted(assigned_keys.intersection(detected_domains))
        if not matching_keys:
            continue

        per_domain = {
            key: domain_counts[key]
            for key in matching_keys
        }
        relevant_count = (
            version.legal_records.filter(
                domain_matches__company_domain__key__in=matching_keys
            )
            .distinct()
            .count()
        )
        legal_text_ids = list(
            version.legal_records.filter(
                domain_matches__company_domain__key__in=matching_keys
            )
            .distinct()
            .values_list("id", flat=True)
        )
        match_ids = list(
            version.legal_records.filter(
                company_matches__company=collaborator.company,
                domain_matches__company_domain__key__in=matching_keys,
            )
            .distinct()
            .values_list("company_matches__id", flat=True)
        )
        domain_summary = ", ".join(f"{key}: {value}" for key, value in per_domain.items())

        Notification.objects.create(
            user=collaborator,
            company=collaborator.company,
            title=f"Nouveau Journal Officiel {issue_code}",
            notification_type="NEW_JOURNAL",
            message=(
                f"{relevant_count} texte(s) vous concernent selon vos domaines assignés."
            ),
            metadata={
                "journal_year": run.year,
                "journal_number": run.issue_number,
                "issue_code": issue_code,
                "route_name": "veille_reglementaire",
                "route_path": veille_path,
                "highlight_legal_text_ids": legal_text_ids,
                "highlight_match_ids": [item for item in match_ids if item],
                "matched_domain_keys": matching_keys,
                "legal_text_count": relevant_count,
                "count_per_domain": per_domain,
            },
        )

        _send_import_email(
            subject=f"Textes REGLO correspondant à vos domaines : {issue_code}",
            message=(
                f"{relevant_count} textes du journal {issue_code} vous concernent.\n"
                f"Répartition par domaine assigné : {domain_summary}\n"
                f"Ouvrir la Veille Réglementaire : {settings.FRONTEND_URL}{veille_path}&highlight={','.join(map(str, legal_text_ids))}"
            ),
            recipient_list=[collaborator.email],
        )


def run_manual_import(
    *,
    year: int,
    language: str = "fr",
    issue_number: int | None = None,
    ocr_mode: str | None = None,
    base_dir: Path = Path("data/joradp"),
) -> dict:
    language = language.lower()
    normalized_ocr_mode = _normalize_ocr_mode(ocr_mode or suggest_ocr_mode(year))
    public_ocr_mode = _public_ocr_mode(normalized_ocr_mode)

    run = ScraperRun.objects.create(
        year=year,
        language=language,
        issue_number=issue_number,
        ocr_mode=public_ocr_mode,
        mode="manual",
    )

    discovery = None
    if issue_number is None:
        issue_number, discovery = _discover_issue_number(year, language)
        if not issue_number:
            run = _complete_run(
                run,
                issue_number=None,
                status="unknown",
                result="unknown",
                error_message=discovery.get("error") or "Le dernier numéro n'a pas pu être déterminé.",
                metadata=_technical_metadata(
                    discovery=discovery,
                    ocr_mode=normalized_ocr_mode,
                    error_type=discovery.get("status") or "unknown",
                ),
            )
            return _response_from_run(run)

    url = generate_url(year, issue_number, language)
    existing_document, existing_version = _find_existing_document_version(
        year=year,
        issue_number=issue_number,
        language=language,
        url=url,
    )
    if existing_version:
        parsed_count, parse_error = _ensure_legal_records_for_version(
            version=existing_version,
            year=year,
            language=language,
        )
        import_status, _ = _classify_completed_import(
            parsed_count=parsed_count,
            parse_error=parse_error,
            extraction_error=None,
        )
        error_message = parse_error or ""
        if not error_message and parsed_count < MIN_SUCCESS_PARSED_RECORDS:
            error_message = (
                f"Téléchargé, mais seulement {parsed_count} textes ont été analysés. "
                "Vérifiez l'extraction ou le parseur."
            )
        run = _complete_run(
            run,
            issue_number=issue_number,
            status=import_status,
            result="already_exists",
            document=existing_document,
            document_version=existing_version,
            parsed_record_count=parsed_count,
            discovered_latest_issue_number=(
                discovery.get("latest_issue_number") if discovery else None
            ),
            error_message=error_message,
            metadata=_technical_metadata(
                fetch_result={"already_exists": True, "downloaded": False},
                discovery=discovery,
                ocr_mode=normalized_ocr_mode,
                parsed_record_count=parsed_count,
                parse_error=parse_error,
            ),
        )
        return _response_from_run(run)

    result = fetch_issue(
        year=year,
        number=issue_number,
        language=language,
        base_dir=base_dir,
        skip_existing=True,
        ocr_mode=normalized_ocr_mode,
    )
    issue_status = result.get("issue_status") or "unknown"

    if issue_status == "missing":
        run = _complete_run(
            run,
            issue_number=issue_number,
            status="failed",
            result="missing",
            error_message=result.get("download_error") or "Le numéro demandé est introuvable.",
            discovered_latest_issue_number=(
                discovery.get("latest_issue_number") if discovery else None
            ),
            metadata=_technical_metadata(
                fetch_result=result,
                discovery=discovery,
                ocr_mode=normalized_ocr_mode,
                error_type="missing",
            ),
        )
        return _response_from_run(run)

    if issue_status in NETWORK_STATUSES:
        run = _complete_run(
            run,
            issue_number=issue_number,
            status="unknown",
            result=issue_status if issue_status in dict(ScraperRun.RESULT_CHOICES) else "unknown",
            error_message=result.get("download_error") or "Le statut du numéro est indéterminé.",
            discovered_latest_issue_number=(
                discovery.get("latest_issue_number") if discovery else None
            ),
            metadata=_technical_metadata(
                fetch_result=result,
                discovery=discovery,
                ocr_mode=normalized_ocr_mode,
                error_type=issue_status,
            ),
        )
        return _response_from_run(run)

    document, version, parsed_count, parse_error = _create_document_version_from_fetch(
        year=year,
        issue_number=issue_number,
        language=language,
        result=result,
    )
    status, _toast_level = _classify_completed_import(
        parsed_count=parsed_count,
        parse_error=parse_error,
        extraction_error=result.get("extraction_error"),
    )

    error_parts = [
        error
        for error in [result.get("extraction_error"), parse_error]
        if error
    ]
    if parsed_count < MIN_SUCCESS_PARSED_RECORDS:
        error_parts.append(
            f"Téléchargé, mais seulement {parsed_count} textes ont été analysés. Vérifiez l'extraction ou le parseur."
        )
    run_result = "already_exists" if result.get("already_exists") else "downloaded"
    run = _complete_run(
        run,
        issue_number=issue_number,
        status=status,
        result=run_result,
        document=document,
        document_version=version,
        parsed_record_count=parsed_count,
        discovered_latest_issue_number=(
            discovery.get("latest_issue_number") if discovery else None
        ),
        error_message="; ".join(error_parts),
        metadata=_technical_metadata(
            fetch_result=result,
            discovery=discovery,
            ocr_mode=normalized_ocr_mode,
            parsed_record_count=parsed_count,
            parse_error=parse_error,
            error_type=_error_type(result),
        ),
    )
    if run.status == "success" and run.result == "downloaded":
        _notify_successful_import(run=run, version=version)
    return _response_from_run(run)
