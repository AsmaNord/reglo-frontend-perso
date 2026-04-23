from __future__ import annotations

from reglo.sources.joradp.fr_models import LegalTextRecord
from reglo.sources.joradp.fr_parser_utils import (
    extract_explicit_authority_from_text,
    extract_keywords_from_text,
    extract_nature_reference_date,
    map_institution_to_sector,
    normalize_title_for_search,
)
from reglo.sources.joradp.fr_structure import StructuredBlock


def build_legal_text_record_from_block(
    *,
    block: StructuredBlock,
    issue_year: int | None,
    journal_number: str | None,
    issue_publication_date: str | None,
) -> LegalTextRecord:
    title = block.title
    nature_entry, text_reference, text_date = extract_nature_reference_date(title)

    authority_entry = None
    if block.context.authority_label:
        authority_entry = {
            "label": block.context.authority_label,
            "key": block.context.authority_key,
        }
    else:
        authority_entry = extract_explicit_authority_from_text(title, block.body_lines)

    sector_entry = None
    if block.context.sector_label:
        sector_entry = {
            "label": block.context.sector_label,
            "key": block.context.sector_key,
        }
    elif authority_entry and authority_entry.get("label"):
        sector_entry = map_institution_to_sector(authority_entry["label"])

    record = LegalTextRecord(
        issue_year=issue_year,
        sector=sector_entry["label"] if sector_entry else None,
        sector_key=sector_entry["key"] if sector_entry else None,
        institution_or_ministry=authority_entry["label"] if authority_entry else None,
        institution_key=authority_entry["key"] if authority_entry else None,
        nature=nature_entry["label"] if nature_entry else None,
        nature_key=nature_entry["key"] if nature_entry else None,
        text_reference=text_reference,
        text_date=text_date,
        title=title,
        normalized_title=normalize_title_for_search(title),
        page_start=block.page_start,
        page_end=block.page_end,
        raw_text=block.raw_text,
    )

    record.journal_reference.journal_number = journal_number
    record.journal_reference.publication_date = issue_publication_date
    record.journal_reference.page = block.page_start
    record.keywords = extract_keywords_from_text(title=title, raw_text=record.raw_text)
    return record
