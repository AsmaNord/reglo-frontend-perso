from typing import List

from reglo.sources.joradp.fr_issue import extract_body_pages
from reglo.sources.joradp.fr_models import LegalTextRecord
from reglo.sources.joradp.fr_parser_utils import (
    clean_french_legal_block,
    extract_institution_headings,
    extract_issue_metadata,
    extract_keywords_from_text,
    extract_page_positions,
    map_institution_to_sector,
)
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
    page_positions = extract_page_positions(text)
    institution_positions = extract_institution_headings(text)

    body_pages = extract_body_pages(text)
    body_text = "\n\n".join(page_text for _, page_text in body_pages)

    blocks = split_into_legal_blocks(body_text)
    records: List[LegalTextRecord] = []

    for block in blocks:
        clean_block = clean_french_legal_block(block)
        lines = clean_block.splitlines()

        block_start = text.find(block)

        detected_institution = institution_or_ministry
        for heading, pos in reversed(institution_positions):
            if pos <= block_start:
                detected_institution = heading.title()
                break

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
            sector=sector or map_institution_to_sector(detected_institution),
            institution_or_ministry=detected_institution,
            raw_text=clean_block,
        )

        record.journal_reference.journal_number = journal_number
        record.journal_reference.publication_date = publication_date

        page = None
        for p, pos in reversed(page_positions):
            if pos <= block_start:
                page = p
                break

        record.page_start = page
        record.journal_reference.page = page

        record.keywords = extract_keywords_from_text(
            title=record.title or "",
            raw_text=record.raw_text,
        )

        records.append(record)

    return records
