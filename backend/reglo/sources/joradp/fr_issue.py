from __future__ import annotations

import re
from dataclasses import dataclass, field

PageEntry = tuple[int | None, str]

PAGE_START_RE = re.compile(
    r"(?=JOURNAL OFFICIEL DE LA REPUBLIQUE ALGERIENNE N[°º]\s*\d+\n.+\n.+\n\d{1,3}\n)",
    re.IGNORECASE,
)
PAGE_HEADER_PATTERN = (
    r"JOURNAL\s+OFFICIEL\s+DE\s+LA\s+REPUBLIQUE\s+ALGERIENNE"
    r"\s+N[°º]\s*[\d%OIl]+(?:\b|[^\w])"
)
PAGE_HEADER_ANYWHERE_RE = re.compile(
    rf"\b{PAGE_HEADER_PATTERN}",
    re.IGNORECASE,
)
PAGE_NUMBER_RE = re.compile(r"^\d{1,3}$")
PAGE_NUMBER_PREFIX_RE = re.compile(
    r"^\s*(\d{1,3})\s+JOURNAL\s+OFFICIEL\b",
    re.IGNORECASE,
)
PAGE_NUMBER_SUFFIX_RE = re.compile(
    r"\bN[°º]\s*[\d%OIl]+\s+(\d{1,3})\s*$",
    re.IGNORECASE,
)
DATE_LINE_RE = re.compile(
    r"^(?:correspondant\s+au\s+)?(?:\d{1,2}|aouel|1er)?\s*(?:"
    r"janvier|fevrier|février|mars|avril|mai|juin|juillet|aout|août|septembre|"
    r"octobre|novembre|decembre|décembre|moharram|safar|rabie|joumada|rajab|"
    r"chaabane|chaâbane|ramadhan|chaoual|dhou|hidja|kaada|kaâda|ethania|oula"
    r")(?:\s+[A-Za-zÀ-ÿ'’]+){0,4}\s+\d{4}$",
    re.IGNORECASE,
)


@dataclass(slots=True)
class IssuePage:
    index: int
    page_number: int | None
    raw_text: str
    clean_text: str
    zone: str
    content_lines: list[str] = field(default_factory=list)


def _normalize_text(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n").replace("\x0c", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def _collapse_spaced_caps(line: str) -> str:
    stripped = line.strip()
    if re.fullmatch(r"(?:[A-Z]\s+){2,}[A-Z]", stripped):
        return stripped.replace(" ", "")
    return stripped


def _is_page_header_line(line: str) -> bool:
    return bool(PAGE_HEADER_ANYWHERE_RE.search(_collapse_spaced_caps(line)))


def _looks_like_page_date(line: str) -> bool:
    return bool(DATE_LINE_RE.search(line))


def _line_page_number(line: str) -> int | None:
    stripped = _collapse_spaced_caps(line)
    if PAGE_NUMBER_RE.fullmatch(stripped):
        return int(stripped)

    prefix_match = PAGE_NUMBER_PREFIX_RE.match(stripped)
    if prefix_match:
        return int(prefix_match.group(1))

    suffix_match = PAGE_NUMBER_SUFFIX_RE.search(stripped)
    if suffix_match:
        return int(suffix_match.group(1))

    return None


def _extract_page_number(lines: list[str]) -> int | None:
    for line in lines[:5]:
        page_number = _line_page_number(line)
        if page_number is not None:
            return page_number
    return None


def _header_start_index(lines: list[str], header_index: int) -> int:
    start = header_index
    cursor = header_index - 1
    while cursor >= 0 and header_index - cursor <= 3:
        previous_line = lines[cursor].strip()
        if not previous_line:
            cursor -= 1
            continue
        if _line_page_number(previous_line) is not None or _looks_like_page_date(
            previous_line
        ):
            start = cursor
            cursor -= 1
            continue
        break
    return start


def _line_based_page_starts(text: str) -> tuple[list[str], list[int]]:
    lines = [line.strip() for line in text.splitlines() if line.strip()]
    starts: list[int] = []

    for index, line in enumerate(lines):
        if not _is_page_header_line(line):
            continue
        start = _header_start_index(lines, index)
        if starts and start <= starts[-1]:
            continue
        starts.append(start)

    return lines, starts


def _pages_from_line_starts(lines: list[str], starts: list[int]) -> list[PageEntry]:
    pages: list[PageEntry] = []
    prefix = "\n".join(lines[: starts[0]]).strip()
    if prefix:
        pages.append((None, _normalize_text(prefix)))

    for index, start in enumerate(starts):
        end = starts[index + 1] if index + 1 < len(starts) else len(lines)
        page_lines = lines[start:end]
        page_number = _extract_page_number(page_lines)
        pages.append((page_number, _normalize_text("\n".join(page_lines))))

    return pages


def split_issue_into_pages(text: str) -> list[PageEntry]:
    """Split one extracted JORADP issue text into logical page chunks."""

    normalized = text.replace("\r\n", "\n").replace("\r", "\n").replace("\x0c", "\n")
    matches = list(PAGE_START_RE.finditer(normalized))
    lines, starts = _line_based_page_starts(normalized)

    if starts and len(starts) > len(matches):
        return _pages_from_line_starts(lines, starts)

    if not matches:
        if not starts:
            return [(None, _normalize_text(normalized))]
        return _pages_from_line_starts(lines, starts)

    pages: list[PageEntry] = []
    prefix = normalized[: matches[0].start()].strip()
    if prefix:
        pages.append((None, _normalize_text(prefix)))

    for index, match in enumerate(matches):
        start = match.start()
        end = matches[index + 1].start() if index + 1 < len(matches) else len(normalized)
        chunk = normalized[start:end].strip()
        lines = [line.strip() for line in chunk.splitlines() if line.strip()]

        page_number = None
        if len(lines) >= 4 and PAGE_NUMBER_RE.fullmatch(lines[3]):
            page_number = int(lines[3])

        pages.append((page_number, _normalize_text(chunk)))

    return pages


def _strip_page_chrome(page_text: str) -> list[str]:
    lines = [line.strip() for line in page_text.splitlines()]
    lines = [_collapse_spaced_caps(line) for line in lines if line.strip()]

    start = 0
    header_index = next(
        (index for index, line in enumerate(lines[:4]) if _is_page_header_line(line)),
        None,
    )
    if header_index is not None:
        start = header_index + 1
        while start < len(lines) and start < 6:
            if _line_page_number(lines[start]) is not None or _looks_like_page_date(
                lines[start]
            ):
                start += 1
                continue
            break

    content = lines[start:]
    while content and PAGE_NUMBER_RE.fullmatch(content[-1]):
        content.pop()
    return content


def classify_page(page_text: str) -> str:
    """Classify a logical page as cover, sommaire, or body."""

    lines = _strip_page_chrome(page_text)
    text = "\n".join(lines).upper()
    top = "\n".join(lines[:15]).upper()

    cover_score = 0
    sommaire_score = 0
    body_score = 0

    cover_markers = [
        "ABONNEMENT",
        "IMPRIMERIE OFFICIELLE",
        "DIRECTION ET REDACTION",
        "SECRETARIAT GENERAL",
        "WWW.JORADP.DZ",
        "TARIF DES INSERTIONS",
    ]
    sommaire_markers = [
        "SOMMAIRE",
        "SOMMAIRE (SUITE)",
        "CONVENTIONS ET ACCORDS INTERNATIONAUX",
    ]
    body_markers = [
        "ARTICLE 1ER",
        "ART. 1ER",
        "VU LA CONSTITUTION",
        "PROMULGUE LA LOI DONT LA TENEUR SUIT",
        "DECRETE :",
        "ARRETENT :",
        "ARRETE /DECIDE",
    ]

    for marker in cover_markers:
        if marker in text:
            cover_score += 2
    for marker in sommaire_markers:
        if marker in top:
            sommaire_score += 3
    for marker in body_markers:
        if marker in text:
            body_score += 3

    dotted_lines = sum(1 for line in lines if re.search(r"\.{8,}", line))
    numeric_lines = sum(1 for line in lines if PAGE_NUMBER_RE.fullmatch(line))
    if dotted_lines >= 2:
        sommaire_score += 2
    if numeric_lines >= 4 and "SOMMAIRE" in top:
        sommaire_score += 2

    if re.search(r"^(LOI|DECRET|ARRETE|DECISION|ORDONNANCE|AVIS)\b", text, re.MULTILINE):
        body_score += 3

    if cover_score >= max(sommaire_score, body_score) and cover_score >= 3:
        return "cover"
    if sommaire_score >= max(cover_score, body_score) and sommaire_score >= 3:
        return "sommaire"
    return "body"


def build_issue_pages(text: str) -> list[IssuePage]:
    pages: list[IssuePage] = []
    for index, (page_number, page_text) in enumerate(split_issue_into_pages(text), start=1):
        clean_text = _normalize_text(page_text)
        pages.append(
            IssuePage(
                index=index,
                page_number=page_number,
                raw_text=page_text,
                clean_text=clean_text,
                zone=classify_page(clean_text),
                content_lines=_strip_page_chrome(clean_text),
            )
        )
    return pages


def extract_body_pages(text: str) -> list[PageEntry]:
    """Return only logical body pages with page number and cleaned page text."""

    body_pages: list[PageEntry] = []
    for page in build_issue_pages(text):
        if page.zone == "body":
            body_pages.append((page.page_number, "\n".join(page.content_lines).strip()))
    return body_pages
