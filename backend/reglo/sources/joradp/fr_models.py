from __future__ import annotations

from typing import List, Optional

from pydantic import BaseModel, Field


class JournalRefernce(BaseModel):
    """Official journal reference for one legal text."""

    journal_number: Optional[str] = Field(
        default=None,
        description="Official journal issue number, for example '45'.",
    )
    publication_date: Optional[str] = Field(
        default=None,
        description="Official issue publication date, for example '4 juillet 2024'.",
    )
    page: Optional[int] = Field(
        default=None,
        description="Start page inside the official journal PDF when available.",
    )


class LegalTextRecord(BaseModel):
    """One structured legal text extracted from a JORADP issue."""

    source: str = Field(default="JORADP", description="Official source name.")
    language: str = Field(default="fr", description="Language of the legal text.")

    issue_year: Optional[int] = Field(
        default=None,
        description="Year of the official journal issue.",
    )
    journal_reference: JournalRefernce = Field(
        default_factory=JournalRefernce,
        description="Official journal issue reference.",
    )
    pdf_url: Optional[str] = Field(
        default=None,
        description="Direct source PDF URL.",
    )
    pdf_path: Optional[str] = Field(
        default=None,
        description="Local stored PDF path.",
    )

    sector: Optional[str] = Field(
        default=None,
        description="Canonical official sector label.",
    )
    sector_key: Optional[str] = Field(
        default=None,
        description="Canonical sector key.",
    )
    institution_or_ministry: Optional[str] = Field(
        default=None,
        description="Canonical official institution or ministry label.",
    )
    institution_key: Optional[str] = Field(
        default=None,
        description="Canonical institution or ministry key.",
    )
    nature: Optional[str] = Field(
        default=None,
        description="Canonical nature label, for example 'Decret executif'.",
    )
    nature_key: Optional[str] = Field(
        default=None,
        description="Canonical nature key.",
    )

    text_reference: Optional[str] = Field(
        default=None,
        description="Formal text reference, for example '20-81'.",
    )
    text_date: Optional[str] = Field(
        default=None,
        description="Date carried by the legal text title, not the issue date.",
    )
    title: Optional[str] = Field(
        default=None,
        description="Full legal title or heading.",
    )
    normalized_title: Optional[str] = Field(
        default=None,
        description="Simplified title for search and matching.",
    )

    page_start: Optional[int] = Field(
        default=None,
        description="Start page of the legal text inside the issue.",
    )
    page_end: Optional[int] = Field(
        default=None,
        description="End page when known.",
    )

    raw_text: str = Field(
        default="",
        description="Full extracted block for this legal text.",
    )
    summary_snippet: Optional[str] = Field(
        default=None,
        description="Short readable summary.",
    )

    keywords: List[str] = Field(
        default_factory=list,
        description="Search keywords.",
    )
    company_relevance_tags: List[str] = Field(
        default_factory=list,
        description="Tags used later for company relevance and alerts.",
    )
    suggested_tasks: List[str] = Field(
        default_factory=list,
        description="Suggested follow-up tasks.",
    )
