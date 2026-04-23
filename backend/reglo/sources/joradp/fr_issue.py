from __future__ import annotations

import re
from dataclasses import dataclass, field

PageEntry = tuple[int | None, str]

PAGE_START_RE = re.compile(
    r"(?=JOURNAL OFFICIEL DE LA REPUBLIQUE ALGERIENNE N[°º]\s*\d+\n.+\n.+\n\d{1,3}\n)",
    re.IGNORECASE,
)
PAGE_HEADER_RE = re.compile(
    r"^JOURNAL OFFICIEL DE LA REPUBLIQUE ALGERIENNE N[°º]\s*\d+$",
    re.IGNORECASE,
)
PAGE_NUMBER_RE = re.compile(r"^\d{1,3}$")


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


def split_issue_into_pages(text: str) -> list[PageEntry]:
    """Split one extracted JORADP issue text into logical page chunks."""

    normalized = text.replace("\r\n", "\n").replace("\r", "\n").replace("\x0c", "\n")
    matches = list(PAGE_START_RE.finditer(normalized))

    if not matches:
        return [(None, _normalize_text(normalized))]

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
    if lines and PAGE_HEADER_RE.match(lines[0]):
        start = 1
        while start < len(lines) and start < 4:
            if PAGE_NUMBER_RE.fullmatch(lines[start]):
                start += 1
                break
            start += 1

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
