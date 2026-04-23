from __future__ import annotations

from typing import List

from reglo.sources.joradp.fr_models import LegalTextRecord
from reglo.sources.joradp.fr_service import build_legal_text_record_from_block
from reglo.sources.joradp.fr_structure import StructuredIssue, parse_structured_issue


def inspect_issue_structure(text: str) -> StructuredIssue:
    return parse_structured_issue(text)


def build_records_from_issue_text(
    text: str,
    issue_year: int,
    sector: str | None = None,
    institution_or_ministry: str | None = None,
) -> List[LegalTextRecord]:
    structured_issue = parse_structured_issue(text)

    records: List[LegalTextRecord] = []
    for block in structured_issue.blocks:
        record = build_legal_text_record_from_block(
            block=block,
            issue_year=issue_year,
            journal_number=structured_issue.journal_number,
            issue_publication_date=structured_issue.publication_date,
        )

        if not record.sector and sector:
            record.sector = sector
        if not record.institution_or_ministry and institution_or_ministry:
            record.institution_or_ministry = institution_or_ministry

        if record.title:
            records.append(record)

    return records
