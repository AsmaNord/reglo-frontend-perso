from __future__ import annotations

from dataclasses import dataclass

from apps.core.models import Company, CompanyDomain
from reglo.sources.joradp.domain_taxonomy import (
    COMPANY_DOMAIN_CATALOG,
    DOMAIN_MAPPING_RULES,
)
from reglo.sources.joradp.official_vocab import normalize_official_label

from .models import CompanyLegalTextMatch, LegalTextDomainMatch, LegalTextRecord


@dataclass(slots=True)
class DomainMatchCandidate:
    company_domain: CompanyDomain
    confidence: float
    reason_codes: list[str]
    reason_detail: str
    is_primary: bool


def ensure_company_domains_seeded() -> None:
    existing_keys = set(CompanyDomain.objects.values_list("key", flat=True))
    to_create = [
        CompanyDomain(
            key=entry["key"],
            label=entry["label"],
            description=entry.get("description", ""),
            aliases=entry.get("aliases", []),
            is_active=True,
        )
        for entry in COMPANY_DOMAIN_CATALOG
        if entry["key"] not in existing_keys
    ]
    if to_create:
        CompanyDomain.objects.bulk_create(to_create)


def compute_metadata_review(legal_text: LegalTextRecord) -> tuple[float, list[str]]:
    required_fields = [
        ("title", legal_text.title),
        ("nature_key", legal_text.nature_key),
        ("text_date", legal_text.text_date),
        ("page_start", legal_text.page_start),
    ]
    optional_fields = [
        ("institution_key", legal_text.institution_key),
        ("sector_key", legal_text.sector_key),
        ("text_reference", legal_text.text_reference),
        ("page_end", legal_text.page_end),
    ]

    review_flags: list[str] = []
    score = 0.0

    for field_name, value in required_fields:
        if value:
            score += 0.15
        else:
            review_flags.append(f"missing_{field_name}")

    for field_name, value in optional_fields:
        if value:
            score += 0.1
        else:
            review_flags.append(f"missing_{field_name}")

    if legal_text.nature_key in {"arrete_inter", "decision_conjointe"} and not legal_text.institution_key:
        review_flags.append("interministerial_authority_not_resolved")
    if not legal_text.sector_key and legal_text.institution_key:
        review_flags.append("sector_not_inferred_from_authority")

    return min(round(score, 2), 1.0), sorted(set(review_flags))


def _pattern_hit(text: str, patterns: list[str]) -> list[str]:
    normalized_text = normalize_official_label(text)
    return [
        pattern
        for pattern in patterns
        if normalize_official_label(pattern) in normalized_text
    ]


def get_company_domain_match_candidates(
    legal_text: LegalTextRecord,
) -> list[DomainMatchCandidate]:
    ensure_company_domains_seeded()
    title = legal_text.title or ""
    raw_text = legal_text.raw_text or ""
    candidates: list[DomainMatchCandidate] = []

    domains_by_key = {
        domain.key: domain
        for domain in CompanyDomain.objects.filter(is_active=True)
    }

    for rule in DOMAIN_MAPPING_RULES:
        company_domain = domains_by_key.get(rule["company_domain_key"])
        if not company_domain:
            continue

        reason_codes: list[str] = []
        detail_parts: list[str] = []
        confidence = 0.0

        if legal_text.sector_key and legal_text.sector_key in rule["sector_keys"]:
            reason_codes.append("sector_key")
            detail_parts.append(f"sector_key={legal_text.sector_key}")
            confidence += 0.55

        if (
            legal_text.institution_key
            and legal_text.institution_key in rule["institution_keys"]
        ):
            reason_codes.append("institution_key")
            detail_parts.append(f"institution_key={legal_text.institution_key}")
            confidence += 0.6

        if legal_text.nature_key and legal_text.nature_key in rule["nature_keys"]:
            reason_codes.append("nature_key")
            detail_parts.append(f"nature_key={legal_text.nature_key}")
            confidence += 0.1

        title_hits = _pattern_hit(title, rule["title_patterns"])
        if title_hits:
            reason_codes.append("title_pattern")
            detail_parts.append(f"title_patterns={title_hits}")
            confidence += 0.05

        body_hits = _pattern_hit(raw_text[:2000], rule["body_patterns"])
        if body_hits:
            reason_codes.append("body_pattern")
            detail_parts.append(f"body_patterns={body_hits}")
            confidence += 0.05

        has_structural_match = (
            "sector_key" in reason_codes or "institution_key" in reason_codes
        )
        if not has_structural_match:
            continue

        if reason_codes:
            candidates.append(
                DomainMatchCandidate(
                    company_domain=company_domain,
                    confidence=min(round(confidence, 2), 0.99),
                    reason_codes=reason_codes,
                    reason_detail="; ".join(detail_parts),
                    is_primary="institution_key" in reason_codes
                    or "sector_key" in reason_codes,
                )
            )

    candidates.sort(key=lambda item: item.confidence, reverse=True)
    return candidates


def refresh_company_legal_text_matches(company: Company) -> None:
    CompanyLegalTextMatch.objects.filter(company=company).delete()

    company_domains = list(company.company_domains.all())
    if not company_domains:
        return

    legal_texts = (
        LegalTextRecord.objects.filter(domain_matches__company_domain__in=company_domains)
        .distinct()
        .prefetch_related("domain_matches__company_domain")
    )

    company_domain_keys = {company_domain.key for company_domain in company_domains}
    new_matches: list[CompanyLegalTextMatch] = []

    for legal_text in legal_texts:
        matching_domain_matches = [
            domain_match
            for domain_match in legal_text.domain_matches.all()
            if domain_match.company_domain.key in company_domain_keys
        ]
        if not matching_domain_matches:
            continue

        new_matches.append(
            CompanyLegalTextMatch(
                company=company,
                legal_text=legal_text,
                confidence=max(
                    domain_match.confidence for domain_match in matching_domain_matches
                ),
                matched_domain_keys=sorted(
                    {
                        domain_match.company_domain.key
                        for domain_match in matching_domain_matches
                    }
                ),
                reason_codes=sorted(
                    {
                        reason_code
                        for domain_match in matching_domain_matches
                        for reason_code in domain_match.reason_codes
                    }
                ),
                review_required=legal_text.review_required,
            )
        )

    if new_matches:
        CompanyLegalTextMatch.objects.bulk_create(new_matches)


def refresh_legal_text_relevance(legal_text: LegalTextRecord) -> None:
    confidence, review_flags = compute_metadata_review(legal_text)
    legal_text.metadata_confidence = confidence
    legal_text.review_flags = review_flags
    legal_text.review_required = bool(review_flags)
    legal_text.save(
        update_fields=["metadata_confidence", "review_flags", "review_required"]
    )

    LegalTextDomainMatch.objects.filter(legal_text=legal_text).delete()
    CompanyLegalTextMatch.objects.filter(legal_text=legal_text).delete()

    domain_candidates = get_company_domain_match_candidates(legal_text)
    if not domain_candidates:
        return

    domain_matches = [
        LegalTextDomainMatch(
            legal_text=legal_text,
            company_domain=candidate.company_domain,
            confidence=candidate.confidence,
            reason_codes=candidate.reason_codes,
            reason_detail=candidate.reason_detail,
            is_primary=candidate.is_primary,
        )
        for candidate in domain_candidates
    ]
    LegalTextDomainMatch.objects.bulk_create(domain_matches)

    matched_domain_keys = [candidate.company_domain.key for candidate in domain_candidates]
    company_map: dict[int, dict[str, object]] = {}
    companies = Company.objects.filter(company_domains__key__in=matched_domain_keys).distinct()

    for company in companies:
        company_keys = set(company.company_domains.values_list("key", flat=True))
        intersection = sorted(company_keys.intersection(matched_domain_keys))
        if not intersection:
            continue

        matching_candidates = [
            candidate
            for candidate in domain_candidates
            if candidate.company_domain.key in intersection
        ]
        company_map[company.id] = {
            "company": company,
            "confidence": max(candidate.confidence for candidate in matching_candidates),
            "matched_domain_keys": intersection,
            "reason_codes": sorted(
                {
                    reason
                    for candidate in matching_candidates
                    for reason in candidate.reason_codes
                }
            ),
        }

    CompanyLegalTextMatch.objects.bulk_create(
        [
            CompanyLegalTextMatch(
                company=item["company"],
                legal_text=legal_text,
                confidence=item["confidence"],
                matched_domain_keys=item["matched_domain_keys"],
                reason_codes=item["reason_codes"],
                review_required=legal_text.review_required,
            )
            for item in company_map.values()
        ]
    )
