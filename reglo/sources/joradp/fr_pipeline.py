from typing import List

from reglo.sources.joradp.fr_models import LegalTextRecord
from reglo.sources.joradp.fr_parser_utils import extract_issue_metadata
from reglo.sources.joradp.fr_service import build_legal_text_record_from_title
from reglo.sources.joradp.fr_splitter import split_into_legal_blocks


def build_records_from_issue_text(
    text: str,
    issue_year: int,
    sector: str | None = None,
    institution_or_ministry: str | None = None,
) -> List[LegalTextRecord]:
    """Build many structured records from one full journal text"""

    journal_number, publication_date = extract_issue_metadata(text)

    blocks = split_into_legal_blocks(text)
    records: List[LegalTextRecord] = []

    for block in blocks:
        lines = block.splitlines()

        title_lines = []
        for line in lines[:5]:
            line = line.strip()

            if not line:
                continue

            title_lines.append(line)

            if line.endswith("."):
                break

        title = " ".join(title_lines)

        record = build_legal_text_record_from_title(
            title=title,
            issue_year=issue_year,
            sector=sector,
            institution_or_ministry=institution_or_ministry,
            raw_text=block,
        )

        record.journal_reference.journal_number = journal_number
        record.journal_reference.publication_date = publication_date

        records.append(record)

    return records
