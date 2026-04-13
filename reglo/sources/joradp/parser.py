from __future__ import annotations
from difflib import SequenceMatcher

import re
from typing import List, Optional

from .schema import (
    Act,
    ActTypeNorm,
    Article,
    Issue,
    PageInfo,
    PageType,
    SectionNorm,
    TOCEntry,
)


_BIDI_CHARS = f"[{chr(0x200E)}{chr(0x200F)}{chr(0x202A)}-{chr(0x202E)}{chr(0xFEFF)}]"
_BIDI_REGEX = re.compile(_BIDI_CHARS)


def _clean_text(text: str) -> str:
    text = _BIDI_REGEX.sub("", text)
    return re.sub(r"\s+", " ", text).strip()


def _extract_issue_number(text: str) -> Optional[str]:
    match = re.search(r"العدد\s+[:\-]?\s*(\d+)", text)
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
    if "إعلانات" in s and "بلاغات" in s:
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


def _is_page_number_only(line: str) -> bool:
    return bool(re.fullmatch(r"\d+", line))


def _parse_toc_entries(issue: Issue) -> None:
    current_section_raw: Optional[str] = None
    current_section_norm: SectionNorm = SectionNorm.UNKNOWN
    current_issuer_context: Optional[str] = None
    title_buffer: list[str] = []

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
                title_buffer = []
                current_section_raw = matched_section_raw
                current_section_norm = matched_section_norm
                current_issuer_context = None
                continue

            if (
                current_section_norm == SectionNorm.DECISIONS_OPINIONS
                and _is_probable_issuer_context(line)
            ):
                title_buffer = []
                current_issuer_context = line
                continue

            # Case 1: full title line ends with page number
            page_number = _extract_trailing_page_number(line)
            if page_number is not None:
                title_part = _strip_trailing_page_number(line)

                full_title_parts = []
                if title_buffer:
                    full_title_parts.extend(title_buffer)
                if title_part:
                    full_title_parts.append(title_part)

                full_title = _normalize_toc_line(" ".join(full_title_parts))
                title_buffer = []

                if full_title:
                    issue.toc_entries.append(
                        TOCEntry(
                            section_raw=current_section_raw or "",
                            section_norm=current_section_norm,
                            issuer_context=current_issuer_context,
                            title_raw=full_title,
                            page_start_toc=page_number,
                            toc_page_index=page.page_number,
                        )
                    )
                continue

            # Case 2: page number is alone on its line
            if _is_page_number_only(line) and title_buffer:
                full_title = _normalize_toc_line(" ".join(title_buffer))
                title_buffer = []

                issue.toc_entries.append(
                    TOCEntry(
                        section_raw=current_section_raw or "",
                        section_norm=current_section_norm,
                        issuer_context=current_issuer_context,
                        title_raw=full_title,
                        page_start_toc=page_number,
                        toc_page_index=page.page_number,
                    )
                )
                continue

            # Otherwise treat as part of a wrapped title
            title_buffer.append(line)


ACT_TYPE_PATTERNS = {
    (
        r"^قرار وزاري مشترك\b",
        "قرار وزاري مشترك",
        ActTypeNorm.JOINT_MINISTERIAL_DESCISION,
    ),
    (r"^قرار وزاري\b", "قرار وزاري", ActTypeNorm.MINISTERIAL_DESCISION),
    (r"^مرسوم رئاسي\b", "مرسوم رئاسي", ActTypeNorm.PRESIDENTIAL_DECREE),
    (r"^مرسوم تنفيذي\b", "مرسوم تنفيذي", ActTypeNorm.EXECUTIVE_DECREE),
    (r"^قانون\b", "قانون", ActTypeNorm.LAW),
    (r"^أمر\b", "أمر", ActTypeNorm.ORDER),
    (r"^مقرر\b", "مقرر", ActTypeNorm.DELIBERATION),
    (r"^رأي\b", "رأي", ActTypeNorm.OPINION),
    (r"^اتفاقية\b", "اتفاقية", ActTypeNorm.AGREEMENT),
    (r"^اتفاق\b", "اتفاق", ActTypeNorm.AGREEMENT),
    (r"^قرار\b", "قرار", ActTypeNorm.DECISION),
}


def _normalize_body_line(line: str) -> str:
    return _clean_text(line)


def _match_act_type(line: str) -> tuple[Optional[str], ActTypeNorm]:
    s = _normalize_body_line(line)

    for pattern, raw_label, norm_label in ACT_TYPE_PATTERNS:
        if re.search(pattern, s):
            return raw_label, norm_label

    return None, ActTypeNorm.UNKNOWN


def _is_probable_act_start(line: str) -> bool:
    s = _normalize_body_line(line)

    raw_act_type, _ = _match_act_type(s)
    if raw_act_type is None:
        return False

    has_signal = any(
        keyword in s
        for keyword in (
            "رقم",
            "مؤرخ",
            "الموافق",
            "يتضمن",
            "يحدد",
            "يعدل",
            "يتمم",
            "يتعلق",
            "يصادق",
            "ينشئ",
        )
    )

    return has_signal


def _normalize_act_number(number: str) -> str:
    cleaned = number.strip()
    cleaned = cleaned.replace("–", "-").replace("—", "-").replace("—", "-")
    cleaned = re.sub(r"\s+", "", cleaned)

    parts = [part for part in cleaned.split("-") if part]
    if len(parts) != 2:
        return cleaned

    left, right = parts

    if len(left) == 2 and len(right) >= 1:
        return f"{left}-{right}"

    if len(right) == 2 and len(left) >= 1:
        return f"{right}-{left}"

    return cleaned


def _extract_act_number(title: str) -> tuple[Optional[str], Optional[str]]:
    match = re.search(r"رقم\s*[:\-]?\s*([0-9]{1,4}\s*[-/]\s*[0-9]{1,4})", title)

    if not match:
        return None, None

    raw_number = _clean_text(match.group(1))
    norm_number = _normalize_act_number(raw_number)

    return raw_number, norm_number


def _extract_act_dates(title: str) -> tuple[Optional[str], Optional[str]]:
    match = re.search(
        r"(\d{1,2}\s+\S+\s+\d{4})\s+الموافق\s+(\d{1,2}\s+\S+\s+\d{4})",
        title,
    )

    if not match:
        return None, None

    return _clean_text(match.group(1)), _clean_text(match.group(2))


def _extract_subject_raw(title: str) -> Optional[str]:
    date_match = re.search(
        r"(\d{1,2}\s+\S+\s+\d{4})\s+الموافق\s+(\d{1,2}\s+\S+\s+\d{4})",
        title,
    )

    if date_match:
        subject = title[date_match.end() :].strip(" :.-")
        return _clean_text(subject) if subject else None

    verb_match = re.search(
        r"\b(ينشئ|يصادق|يتعلق|يتمم|يعدل|يحدد|يتضمن)\b.*",
        title,
    )

    if verb_match:
        return _clean_text(verb_match.group(0))

    return None


def _enrich_act_headers(issue: Issue) -> None:
    for act in issue.acts:
        act.act_number_raw, act.act_number_norm = _extract_act_number(act.title_raw)
        act.act_date_hijri, act.act_date_gregorian = _extract_act_dates(act.title_raw)
        act.subject_raw = _extract_subject_raw(act.title_raw)


def _parse_body_acts(issue: Issue) -> None:
    current_section_raw: Optional[str] = None
    current_section_norm: SectionNorm = SectionNorm.UNKNOWN
    current_issuer_context: Optional[str] = None
    current_act: Optional[Act] = None
    last_body_page_number: Optional[int] = None

    for page in issue.pages:
        if page.page_type != PageType.BODY:
            continue

        last_body_page_number = page.page_number

        for raw_line in page.text.splitlines():
            line = _normalize_body_line(raw_line)

            if not line:
                continue

            matched_section_raw, matched_section_norm = _match_section(line)
            if matched_section_norm != SectionNorm.UNKNOWN:
                if current_act is not None:
                    current_act.page_end = page.page_number
                    issue.acts.append(current_act)
                    current_act = None

                current_section_raw = matched_section_raw
                current_section_norm = matched_section_norm
                current_issuer_context = None
                continue

            if (
                current_section_norm == SectionNorm.DECISIONS_OPINIONS
                and _is_probable_issuer_context(line)
            ):
                if current_act is not None:
                    current_act.page_end = page.page_number
                    issue.acts.append(current_act)
                    current_act = None

                current_issuer_context = line
                continue

            if _is_probable_act_start(line):
                if current_act is not None:
                    current_act.page_end = page.page_number
                    issue.acts.append(current_act)

                act_type_raw, act_type_norm = _match_act_type(line)

                current_act = Act(
                    section_norm=current_section_norm,
                    issuer_context=current_issuer_context,
                    act_type_raw=act_type_raw or "",
                    act_type_norm=act_type_norm,
                    title_raw=line,
                    page_start=page.page_number,
                    page_end=page.page_number,
                    body_text=line,
                )
                continue

            if current_act is not None:
                current_act.page_end = page.page_number
                if current_act.body_text:
                    current_act.body_text += "\n" + line
                else:
                    current_act.body_text = line

        if current_act is not None:
            current_act.page_end = last_body_page_number
            issue.acts.append(current_act)


ARTICLE_START_RE = re.compile(
    r"^(?P<label>المادة\s+(?:الاولى|الأولى|\d+(?:\s+مكرر(?:\s+\d+)?)?))\s*[:：\-]?\s*(?P<rest>.*)$"
)


def _normalize_article_label(raw_label: str) -> str:
    label = _clean_text(raw_label)
    label = re.sub(r"^المادة\s+", "", label)

    if label in {"الاولى", "الأولى"}:
        return "1"

    return label


def _split_articles_for_act(act: Act) -> None:
    act.articles = []

    curren_article: Optional[Article] = None
    article_index = 0

    for raw_line in act.body_text.splitlines():
        line = _normalize_body_line(raw_line)

        if not line:
            continue

        # Skip the act title line itself
        if line == act.title_raw:
            continue

        match = ARTICLE_START_RE.match(line)
        if match:
            if curren_article is not None:
                act.articles.append(curren_article)

            article_index += 1
            article_label_raw = match.group("label")
            article_label_norm = _normalize_article_label(article_label_raw)
            article_text = _clean_text(match.group("rest"))

            curren_article = Article(
                article_label_raw=article_label_raw,
                article_label_norm=article_label_norm,
                text=article_text,
                order_index=article_index,
            )
            continue

        if curren_article is not None:
            if curren_article.text:
                curren_article.text += "\n" + line
            else:
                curren_article.text = line

    if curren_article is not None:
        act.articles.append(curren_article)


def _parse_articles(issue: Issue) -> None:
    for act in issue.acts:
        _split_articles_for_act(act)


def _normalize_match_text(text: str) -> str:
    text = _clean_text(text)

    # remove act number pattern
    text = re.sub(r"\bرقم\s+\d{1,4}\s+[0-9]{1,4}\b", " ", text)
    text = re.sub(r"\bرقم\s+\d{1,4}\s*[/-]\s*\d{1,4}\b", " ", text)

    text = text.replace(",", " ")
    text = text.replace("ـ", "")
    text = re.sub(r"[.\u2026:؛;,\-–—]+", " ", text)

    text = re.sub(r"\s+", " ", text)
    return text.strip()


def _title_similarity(a: str, b: str) -> float:
    a_norm = _normalize_match_text(a)
    b_norm = _normalize_match_text(b)

    if not a_norm or not b_norm:
        return 0.0

    return SequenceMatcher(None, a_norm, b_norm).ratio()


def _same_issuer(a: Optional[str], b: Optional[str]) -> bool:
    if not a or not b:
        return False

    return _normalize_match_text(a) == _normalize_match_text(b)


def _find_best_toc_entry_for_act(
    act: Act, toc_entries: list[TOCEntry]
) -> tuple[Optional[TOCEntry], float]:
    candidates = [
        entry for entry in toc_entries if entry.section_norm == act.section_norm
    ]

    if not candidates:
        return None, 0.0

    issuer_matched_candidates = [
        entry
        for entry in candidates
        if _same_issuer(act.issuer_context, entry.issuer_context)
    ]

    if issuer_matched_candidates:
        candidates = issuer_matched_candidates

    best_entry: Optional[TOCEntry] = None
    best_score = -1.0

    for entry in candidates:
        score = _title_similarity(act.title_raw, entry.title_raw)

        if _same_issuer(act.issuer_context, entry.issuer_context):
            score = min(score + 0.05, 1.0)

        if score > best_score:
            best_entry = entry
            best_score = score

    return best_entry, best_score


def _match_acts_to_toc(issue: Issue) -> None:
    for act in issue.acts:
        best_entry, best_score = _find_best_toc_entry_for_act(act, issue.toc_entries)

        if best_entry is None:
            act.toc_match_title = None
            act.toc_match_page = None
            act.toc_match_score = 0.0
            continue

        act.toc_match_title = best_entry.title_raw
        act.toc_match_page = best_entry.page_start_toc
        act.toc_match_score = round(best_score, 3)


def _compute_act_confidence(act: Act) -> float:
    score = 0.0

    if act.act_type_norm != ActTypeNorm.UNKNOWN:
        score += 0.20

    if act.title_raw:
        score += 0.10

    if act.act_date_hijri and act.act_date_gregorian:
        score += 0.20

    if act.subject_raw:
        score += 0.10

    if act.articles:
        score += 0.20

    score += 0.20 * act.toc_match_score

    if act.issuer_context:
        score += 0.05

    if act.act_number_norm:
        score += 0.05

    return round(min(score, 1.0), 3)


def _score_acts(issue: Issue) -> None:
    for act in issue.acts:
        act.confidence = _compute_act_confidence(act)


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
    _parse_body_acts(issue)
    _enrich_act_headers(issue)
    _parse_articles(issue)
    _match_acts_to_toc(issue)
    _score_acts(issue)

    return issue
