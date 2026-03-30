from __future__ import annotations

from enum import Enum
from typing import List, Optional

from pydantic import BaseModel, Field


# ==============================
# Enums
# ==============================


class SectionNorm(str, Enum):
    LAWS = "LAWS"
    ORDERS = "ORDERS"
    INTERNATIONAL_AGREEMENTS = "INTERNATIONAL_AGREEMENTS"
    REGULATORY_AGREEMENTS = "REGULATORY_AGREEMENTS"
    INDIVIDUAL_DECREES = "INDIVIDUAL_DECREES"
    DECISIONS_OPINIONS = "DECISIONS_OPINIONS"
    ANNOUNCEMENTS = "ANNOUNCEMENTS"
    UNKNOWN = "UNKNOWN"


class ActTypeNorm(str, Enum):
    LAW = "LAW"
    ORDER = "ORDER"
    PRESIDENTIAL_DECREE = "PRESIDENTIAL_DECREE"
    EXECUTIVE_DECREE = "EXECUTIVE_DECREE"
    MINISTERIAL_DECREE = "MINISTERIAL_DECREE"
    JOINT_MINISTERIAL_DESCISION = "JOINT_MINISTERIAL_DESCISION"
    DECISION = "DECISION"
    DELIBERATION = "DELIBERATION"
    OPINION = "OPINION"
    NOTICE = "NOTICE"
    ANNOUNCEMENT = "ANNOUNCEMENT"
    AGREEMENT = "AGREEMENT"
    UNKNOWN = "UNKNOWN"


class PageType(str, Enum):
    COVER = "COVER"
    TOC = "TOC"
    BODY = "BODY"
    UNKNOWN = "UNKNOWN"


# ==============================
# Small child objects
# ==============================


class PageInfo(BaseModel):
    page_number: int = Field(..., description="1-based page number inside the PDF")
    page_type: PageType = Field(default=PageType.UNKNOWN)
    text: str = Field(default="", description="Raw extracted text for this page")


class Article(BaseModel):
    article_label_raw: str = Field(
        ...,
        description="Raw article label as found in text, e.g. ' الأولىالمادة' or 'مكرر 3 المادة'",
    )
    article_label_norm: Optional[str] = Field(
        default=None, description="Normalized article label, e.g. '1', 'مكرر 3'"
    )
    text: str = Field(default="", description="Full article text")
    order_index: int = Field(..., description="Order of the article inside the act")


class Annex(BaseModel):
    title_raw: Optional[str] = Field(
        default=None,
        description="Free text for now, e.g. 'ANNEX', 'TABLE', 'ATTACHMENT'",
    )
    text: str = Field(default="", description="Full annex text")
    page_start: Optional[int] = None
    page_end: Optional[int] = None
    order_index: int = Field(..., description="Order of the annex inside the act")


class TOCEntry(BaseModel):
    section_raw: str = Field(..., description="Raw section title from the TOC")
    section_norm: SectionNorm = Field(
        default=SectionNorm.UNKNOWN, description="Normalized section enum"
    )
    issuer_context: Optional[str] = Field(
        default=None,
        description="Issuer heading if present, usually under قررات، مقررات، آراء",
    )
    title_raw: str = Field(..., description="Raw TOC title line")
    page_start_toc: Optional[int] = Field(
        default=None, description="Start page number as written in the TOC"
    )
    toc_page_index: Optional[int] = Field(
        default=None,
        description="Actual PDF page number where this TOC entry was found",
    )


# ==============================
# Main act object
# ==============================


class Act(BaseModel):
    # Context
    section_norm: SectionNorm = Field(default=SectionNorm.UNKNOWN)
    issuer_context: Optional[str] = Field(
        default=None, description="Current ministry / institution heading if applicable"
    )

    # Header parsing
    act_type_raw: str = Field(default="", description="Raw legal type, e.g. ''")
    act_type_norm: ActTypeNorm = Field(default=ActTypeNorm.UNKNOWN)
    act_number_raw: Optional[str] = Field(
        default=None, description="Raw act number exactly as exctracted"
    )
    act_number_norm: Optional[str] = Field(
        default=None, description="Normalized act number, e.g. '14-153'"
    )
    act_number_hijri: Optional[str] = Field(
        default=None, description="Hijri act date as text"
    )
    act_date_gregorian: Optional[str] = Field(
        default="", description="Gregorian act date as text"
    )
    title_raw: str = Field(default="", description="Full raw act title/header")
    subject_raw: Optional[str] = Field(
        default=None, description="Subject tail, usually after the date"
    )

    # Location in issue
    page_start: Optional[int] = None
    page_end: Optional[int] = None

    # Body parsing
    preamble_text: Optional[str] = Field(
        default=None, description="Opening block before legal basis / operative formula"
    )
    legal_basis_text: Optional[str] = Field(
        default=None, description="Collected / بناء على و بمقتضى block"
    )
    operative_formula: Optional[str] = Field(
        default=None, description="e.g. / يرسم ما يأتي  يقرر ما يأتي"
    )
    body_text: str = Field(default="", description="Full act text after segmentation")

    articles: List[Article] = Field(default_factory=list)
    annexes: List[Annex] = Field(default_factory=list)

    publication_clause: Optional[str] = Field(
        default=None, description="e.g. ينشر هذا ... في الجريدة الرسمية"
    )
    signature_block: Optional[str] = Field(
        default=None, description="Closing signature/date block"
    )

    # Validation / matching
    toc_match_title: Optional[str] = Field(
        default=None, description="Matched TOC title if found"
    )
    toc_match_page: Optional[int] = Field(
        default=None, description="Matched TOC page if found"
    )
    toc_match_score: float = Field(
        default=0.0, ge=0.0, le=1.0, description="Fuzzy match score against TOC entry"
    )
    confidence: float = Field(
        default=0.0, ge=0.0, le=1.0, description="Overall parser confidence of this act"
    )

    # Special flags
    is_correction: bool = Field(
        default=False,
        description="True if this is an إستدراك or similar correction notice",
    )
    correction_type: Optional[str] = Field(
        default=None, description="Raw correction label if any"
    )


# ==============================
# Top-level issue object
# ==============================


class Issue(BaseModel):
    source_pdf: str = Field(..., description="Path or identifier of the source PDF")
    issue_number: Optional[str] = Field(default=None, description="JORADP issue number")
    issue_year_label: Optional[str] = Field(
        default=None, description="Arabic year label, e.g. السنة الثالثة و الستون"
    )
    publication_date_hijri: Optional[str] = Field(default=None)
    publication_date_gregorian: Optional[str] = Field(default=None)
    page_count: Optional[int] = Field(default=None)
    toc_page_range: List[int] = Field(
        default_factory=list, description="PDF page numbers that belong to the TOC"
    )
    pages: List[PageInfo] = Field(
        default_factory=list, description="Optional full page inventory"
    )
    toc_entries: List[TOCEntry] = Field(default_factory=list)
    acts: List[Act] = Field(default_factory=list)
    parser_version: str = Field(
        default="joradp_arabic_v1", description="Schema/parser version"
    )
