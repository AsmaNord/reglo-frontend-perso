from __future__ import annotations

from typing import List, Optional

from pydantic import BaseModel, Field


class JournalRefernce(BaseModel):
    """Official journal reference for one legal text.
    Example:
    JO N° 45 du 4 juillet 2024, page 4
    """

    journal_number: Optional[str] = Field(
        default=None,
        description="Official journal issue number, for exemple '45'",
    )
    publication_date: Optional[str] = Field(
        default=None,
        description="Official publication date as text, for exemple 4 juillet 2024'",
    )
    page: Optional[int] = Field(
        default=None,
        description="Page number inside the official journal PDF",
    )


class LegalTextRecord(BaseModel):
    """One structured legal text inside one official journal issue.
    This is the main output of the French parser.
    """

    source: str = Field(
        default="JORADP",
        description="Official source name",
    )
    language: str = Field(
        default="fr",
        description="Language of the legal text",
    )

    # Issue-level fields
    issue_year: Optional[int] = Field(
        default=None, description="Year of the official journal issue"
    )
    journal_reference: JournalRefernce = Field(
        default_factory=JournalRefernce,
        description="Official journal reference",
    )
    pdf_url: Optional[str] = Field(
        default=None,
        description="Direct source PDF URL",
    )
    pdf_path: Optional[str] = Field(
        default=None,
        description="Local stored PDF path",
    )

    # Classification fields
    sector: Optional[str] = Field(
        default=None,
        description="Official sector classification",
    )
    institution_or_ministry: Optional[str] = Field(
        default=None,
        description="Official institution or ministry name",
    )
    nature: Optional[str] = Field(
        default=None,
        description="Nature of the legal text, for exemple 'Décret présidentail",
    )

    # Legal text identity
    text_reference: Optional[str] = Field(
        default=None, description="Text number or formal reference, for exemple '24-57'"
    )
    title: Optional[str] = Field(
        default=None,
        description="Full legal title or heading",
    )
    normalized_title: Optional[str] = Field(
        default=None,
        description="Simplified title for search",
    )

    # Location inside issue
    page_start: Optional[int] = Field(
        default=None,
        description="Start page of the legal text inside the issue",
    )
    page_end: Optional[int] = Field(
        default=None,
        description="End page when known",
    )

    # Content
    raw_text: str = Field(
        default="",
        description="Extracted text body of the legal text",
    )
    summary_snippet: Optional[str] = Field(
        default=None,
        description="Short readable summary",
    )

    # Search and relevance
    keywords: List[str] = Field(
        default_factory=list,
        description="Search keywords",
    )
    company_relevance_tags: List[str] = Field(
        default_factory=list, description="Tags used for company relevance and alerts"
    )
    suggested_tasks: List[str] = Field(
        default_factory=list, description="Suggested follow-up tasks"
    )
