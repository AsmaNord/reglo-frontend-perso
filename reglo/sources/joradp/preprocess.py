from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional

import fitz


@dataclass
class ExtractionCandidate:
    name: str
    source_type: str
    pages_raw: list[str]
    page_count: int
    quality_score: float = 0.0
    flags: list[str] = field(default_factory=list)


@dataclass
class PreprocessingResult:
    success: bool
    pdf_path: Path
    language: str

    engine_used: str
    source_type: str

    pages_raw: list[str]
    pages_clean: list[str]
    page_count: int

    joined_text: str

    quality_score: float = 0.0
    flags: list[str] = field(default_factory=list)

    requires_ocr: bool = False
    error: Optional[str] = None


def _clean_page_whitespace(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    lines = [line.rstrip() for line in text.splitlines()]
    return "\n".join(lines).strip()


def build_pymupdf_candidate(pdf_path: Path) -> ExtractionCandidate:
    pages_raw: list[str] = []
    flags: list[str] = []

    with fitz.open(pdf_path) as doc:
        for page in doc:
            raw_text = page.get_text("text", sort=True) or ""

            if not isinstance(raw_text, str):
                raw_text = ""

            text = _clean_page_whitespace(raw_text)
            pages_raw.append(text)

        if not pages_raw:
            flags.append("no_pages_extracted")

        if any(not page.strip() for page in pages_raw):
            flags.append("empty_pages_detected")

        return ExtractionCandidate(
            name="pymupdf_text",
            source_type="pdf_direct",
            pages_raw=pages_raw,
            page_count=len(pages_raw),
            flags=flags,
        )
