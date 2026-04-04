from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path
from typing import Optional

import fitz
import re
import unicodedata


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


ARABIC_ANCHORS = (
    "الجريدة",
    "العدد",
    "الموافق",
    "فهرس",
    "مرسوم",
    "قرار",
    "قانون",
    "المادة",
)

REVERSED_ANCHORS = (
    "ةديرجلا",
    "ددعلا",
    "ددعلا",
    "موسرم",
    "موسرم",
    "ةداملا",
)

_ARABIC_DIGITS = str.maketrans(
    "٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹",
    "01234567890123456789",
)

_EXTRA_CHAR_MAP = str.maketrans(
    {
        "–": "-",
        "—": "-",
        "−": "-",
        "…": "...",
        "\u0640": "",  # tatweel
        "\u200f": "",  # RTL mark
        "\u200e": "",  # LTR mark
        "\u200d": "",  # zero-width joiner
        "\ufeff": "",  # BOM / zero-width no-break
    }
)


def _arabic_char_ratio(text: str) -> float:
    if not text:
        return 0.0

    arabic_chars = 0
    total_chars = 0

    for ch in text:
        if ch.isspace():
            continue

        total_chars += 1
        code = ord(ch)

        if (
            0x0600 <= code <= 0x06FF
            or 0x0750 <= code <= 0x077F
            or 0x08A0 <= code <= 0x08FF
        ):
            arabic_chars += 1

    if total_chars == 0:
        return 0.0

    return arabic_chars / total_chars


def _count_anchor_hits(text: str, anchors: tuple[str, ...]) -> int:
    return sum(text.count(anchor) for anchor in anchors)


def _normalize_line_basic(line: str) -> str:
    line = unicodedata.normalize("NFKC", line)
    line = line.translate(_ARABIC_DIGITS)
    line = line.translate(_EXTRA_CHAR_MAP)
    line = re.sub(r"[ \t]+", " ", line)
    return line.strip()


def normalize_page_text(text: str) -> str:
    lines_out: list[str] = []
    blank_run = 0

    for raw_line in text.replace("\r\n", "\n").replace("\r", "\n").splitlines():
        line = _normalize_line_basic(raw_line)

        if not line:
            blank_run += 1
            if blank_run <= 1:
                lines_out.append("")
            continue

        blank_run = 0
        lines_out.append(line)

    return "\n".join(lines_out).strip()


def normalize_pages(pages: list[str]) -> list[str]:
    return [normalize_page_text(page) for page in pages]


def score_candidate(candidate: ExtractionCandidate) -> float:
    text = "\n".join(candidate.pages_raw)

    if not text.strip():
        candidate.quality_score = 0.0
        if "empty_candidate" not in candidate.flags:
            candidate.flags.append("empty_candidate")
        return candidate.quality_score

    arabic_ratio = _arabic_char_ratio(text)
    anchor_hits = _count_anchor_hits(text, ARABIC_ANCHORS)
    reversed_hits = _count_anchor_hits(text, REVERSED_ANCHORS)

    score = 0.0

    # Page preservation matters a lot for the parser
    if candidate.page_count > 1:
        score += 0.25
    else:
        candidate.flags.append("single_page_candidate")

    # Parser anchors are very important
    score += min(anchor_hits / 12.0, 1.0) * 0.45

    # Arabic ratio is a rough health signal
    score += min(arabic_ratio / 0.35, 1.0) * 0.25

    # Penalties / flags
    if arabic_ratio < 0.15:
        candidate.flags.append("low_arabic_ratio")

    if reversed_hits > 0:
        candidate.flags.append("reversed_text_suspected")
        score -= min(reversed_hits * 0.03, 0.20)

    if "empty_pages_detected" in candidate.flags:
        score -= 0.5

    candidate.quality_score = round(max(0.0, min(score, 1.0)), 3)
    return candidate.quality_score


def preprocess_issue(
    pdf_path: Path, language: str, txt_path: Optional[Path] = None
) -> PreprocessingResult:
    try:
        candidate = build_pymupdf_candidate(pdf_path)
        score_candidate(candidate)

        pages_clean = normalize_pages(candidate.pages_raw)
        joined_text = "_f".join(pages_clean)

        flags = list(candidate.flags)

        requires_ocr = candidate.page_count == 0 or candidate.quality_score < 0.25

        return PreprocessingResult(
            success=True,
            pdf_path=pdf_path,
            language=language,
            engine_used=candidate.name,
            source_type=candidate.source_type,
            pages_raw=candidate.pages_raw,
            pages_clean=pages_clean,
            page_count=candidate.page_count,
            joined_text=joined_text,
            quality_score=candidate.quality_score,
            flags=flags,
            requires_ocr=requires_ocr,
            error=None,
        )

    except Exception as e:
        return PreprocessingResult(
            success=False,
            pdf_path=pdf_path,
            language=language,
            engine_used="pymupdf_text",
            source_type="pdf_direct",
            pages_raw=[],
            pages_clean=[],
            page_count=0,
            joined_text="",
            quality_score=0.0,
            flags=["preprocess_failed"],
            requires_ocr=False,
            error=str(e),
        )
