from __future__ import annotations

import re
from typing import List, Optional

from .schema import Issue, PageInfo, PageType, SectionNorm, TOCEntry


def _clean_text(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip()


def _extract_issue_number(text: str) -> Optional[str]:
    match = re.search(r"العدد\s*[:\-]?\s*(\d+)", text)
    return match.group(1) if match else None


def _extract_issue_year_label(text: str) -> Optional[str]:
    text = _clean_text(text)

    match = re.search(
        r"(السنة\s+[^\d]{2,60}?)(?=\s+\d{1,2}\s+[^\d]{2,40}?\s+\d{4}|$)", text
    )
    return _clean_text(match.group(1)) if match else None


def _extract_publication_dates(text: str) -> tuple[Optional[str], Optional[str]]:
    text = _clean_text(text)

    match = re.search(
        r"(\d{1,2}\s+\S+\s+\d{4})\s+الموافق\s+(\d{1,2}\s+\S+\s+\d{4})",
        text,
    )
    if not match:
        return None, None

    return match.group(1), match.group(2)


SECTION_LABELS = {
    "قوانين": SectionNorm.LAWS,
    "أوامر": SectionNorm.ORDERS,
    "اتفاقيات واتفاقات دولية": SectionNorm.INTERNATIONAL_AGREEMENTS,
    "مراسيم تنظيمية": SectionNorm.REGULATORY_DECREES,
    "مراسيم فردية": SectionNorm.INDIVIDUAL_DECREES,
    "قررات مقررات آراء": SectionNorm.DECISIONS_OPINIONS,
    "إعلانات و بلاغات": SectionNorm.ANNOUNCEMENTS,
}


def _normalize_toc_line(line: str) -> str:
    line = line.strip()
    line = line.replace(",", " ")
    line = line.replace("ـ", "")
    line = re.sub(r"[.\u2026:;\-–—]+", " ", line)
    line = re.sub(r"\s+", " ", line)
    return line.strip()


def _match_section(line: str) -> tuple[Optional[str], SectionNorm]:
    s = _normalize_toc_line(line)

    if "قوانين" in s:
        return "قوانين", SectionNorm.LAWS
    if "أوامر" in s:
        return "أوامر", SectionNorm.ORDERS
    if "اتفاقيات" in s and "دولية" in s:
        return "اتفاقيات واتفاقات دولية", SectionNorm.INTERNATIONAL_AGREEMENTS
    if "مراسيم" in s and "تنظيمية" in s:
        return "مراسيم تنظيمية", SectionNorm.REGULATORY_DECREES
    if "مراسيم" in s and "فردية" in s:
        return "مراسيم فردية", SectionNorm.INDIVIDUAL_DECREES
    if "قرارات" in s and "آراء" in s and "مقررات" in s:
        return "قرارات، مقررات، آراء", SectionNorm.DECISIONS_OPINIONS
    if "إعلانات" and "بلاغات" in s:
        return "إعلانات و بلاغات", SectionNorm.ANNOUNCEMENTS

    return None, SectionNorm.UNKNOWN


def _extract_trailing_page_number(line: str) -> Optional[int]:
    match = re.search(r"(\d+)\s*$", line)
    return int(match.group(1)) if match else None


def _strip_trailing_page_number(line: str) -> str:
    line = re.sub(r"\s*\d+\s*$", "", line)
    return _normalize_toc_line(line)


def _is_toc_header(line: str) -> bool:
    normalized = _normalize_toc_line(line)
    return normalized in {"فهرس(تابع)", "فهرس (تابع)", "فهرس"}


def _is_probable_issuer_context(line: str) -> bool:
    s = _normalize_toc_line(line)

    return (
        s.startswith("وزارة")
        or "بنك الجزائر" in s
        or s.startswith("سلطة")
        or s.startswith("المجلس")
        or s.startswith("المديرية")
    )


def _parse_toc_entries(issue: Issue) -> None:
    current_section_raw: Optional[str] = None
    current_section_norm: SectionNorm = SectionNorm.UNKNOWN
    current_issuer_context: Optional[str] = None

    for page in issue.pages:
        if page.page_type != PageType.TOC:
            continue

        for raw_line in page.text.splitlines():
            line = _normalize_toc_line(raw_line)

            if not line:
                continue

            if _is_toc_header(line):
                continue

            matched_section_raw, matched_section_norm = _match_section(line)
            if matched_section_norm != SectionNorm.UNKNOWN:
                current_section_raw = matched_section_raw
                current_section_norm = matched_section_norm
                current_issuer_context = None
                continue

            if (
                current_section_norm == SectionNorm.DECISIONS_OPINIONS
                and _is_probable_issuer_context(line)
            ):
                current_issuer_context = line
                continue

            page_number = _extract_trailing_page_number(line)
            if page_number is None:
                continue

            title = _strip_trailing_page_number(line)
            if not title:
                continue

            issue.toc_entries.append(
                TOCEntry(
                    section_raw=current_section_raw or "",
                    section_norm=current_section_norm,
                    issuer_context=current_issuer_context,
                    title_raw=title,
                    page_start_toc=page_number,
                    toc_page_index=page.page_number,
                )
            )


def parse_issue(pdf_path: str, pages_text: List[str]) -> Issue:
    issue = Issue(
        source_pdf=pdf_path,
        page_count=len(pages_text),
    )

    for i, text in enumerate(pages_text, start=1):
        page_text = text.strip()

        if i == 1:
            page_type = PageType.COVER
        elif "فهرس" in page_text:
            page_type = PageType.TOC
        else:
            page_type = PageType.BODY

        issue.pages.append(
            PageInfo(
                page_number=i,
                page_type=page_type,
                text=page_text,
            )
        )

    if issue.pages:
        cover_text = issue.pages[0].text
        issue.issue_number = _extract_issue_number(cover_text)
        issue.issue_year_label = _extract_issue_year_label(cover_text)
        (issue.publication_date_hijri, issue.publication_date_gregorian) = (
            _extract_publication_dates(cover_text)
        )

    issue.toc_page_range = [
        page.page_number for page in issue.pages if page.page_type == PageType.TOC
    ]

    _parse_toc_entries(issue)

    return issue
