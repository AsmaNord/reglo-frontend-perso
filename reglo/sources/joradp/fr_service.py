from reglo.sources.joradp.fr_models import LegalTextRecord
from reglo.sources.joradp.fr_parser_utils import (
    extract_nature_reference_date,
    normalize_title_for_search,
)


def build_legal_text_record_from_title(
    title: str,
    issue_year: int,
    sector: str | None = None,
    institution_or_ministry: str | None = None,
    page_start: int | None = None,
    raw_text: str = "",
) -> LegalTextRecord:
    """Build one LegalTextRecord from a French legal title.
    This is the first small builder for the French parser.
    """

    nature, text_reference, extracted_date = extract_nature_reference_date(title)

    record = LegalTextRecord(
        issue_year=issue_year,
        sector=sector,
        institution_or_ministry=institution_or_ministry,
        nature=nature,
        text_reference=text_reference,
        title=title,
        normalized_title=normalize_title_for_search(title),
        page_start=page_start,
        raw_text=raw_text,
    )

    if extracted_date:
        record.journal_reference.publication_date = extracted_date

    return record
