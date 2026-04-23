from __future__ import annotations

from dataclasses import dataclass, field, replace

from reglo.sources.joradp.fr_issue import IssuePage, build_issue_pages
from reglo.sources.joradp.fr_parser_utils import (
    clean_french_legal_block,
    cleanup_line,
    extract_issue_metadata,
    extract_title_lines,
    is_probable_title_start,
    is_separator_line,
    is_signature_line,
    join_wrapped_lines,
    looks_like_upper_heading,
    map_institution_to_sector,
)
from reglo.sources.joradp.official_vocab import (
    find_official_authority,
    normalize_official_label,
)

NATURE_SECTION_MAP = {
    "LOIS": "LOIS",
    "DECRETS": "DECRETS",
    "DECISIONS INDIVIDUELLES": "DECISIONS INDIVIDUELLES",
    "ARRETES, DECISIONS ET AVIS": "ARRETES, DECISIONS ET AVIS",
    "CONVENTIONS ET ACCORDS INTERNATIONAUX": "CONVENTIONS ET ACCORDS INTERNATIONAUX",
}


@dataclass(slots=True)
class StructuralEvent:
    event_type: str
    page_number: int | None
    line_number: int
    text: str
    value: str | None = None


@dataclass(slots=True)
class StructuralContext:
    nature_section: str | None = None
    authority_label: str | None = None
    authority_key: str | None = None
    sector_label: str | None = None
    sector_key: str | None = None


@dataclass(slots=True)
class StructuredLine:
    page_number: int | None
    page_index: int
    line_number: int
    text: str


@dataclass(slots=True)
class StructuredBlock:
    title_lines: list[str]
    body_lines: list[str] = field(default_factory=list)
    context: StructuralContext = field(default_factory=StructuralContext)
    page_start: int | None = None
    page_end: int | None = None

    @property
    def title(self) -> str:
        return join_wrapped_lines(self.title_lines)

    @property
    def raw_text(self) -> str:
        return clean_french_legal_block(
            "\n".join([*self.title_lines, *self.body_lines]).strip()
        )


@dataclass(slots=True)
class StructuredIssue:
    journal_number: str | None
    publication_date: str | None
    pages: list[IssuePage]
    body_pages: list[IssuePage]
    events: list[StructuralEvent]
    blocks: list[StructuredBlock]


def _flatten_body_lines(body_pages: list[IssuePage]) -> list[StructuredLine]:
    flattened: list[StructuredLine] = []
    for page in body_pages:
        for line_number, raw_line in enumerate(page.content_lines, start=1):
            text = cleanup_line(raw_line)
            if not text:
                continue
            flattened.append(
                StructuredLine(
                    page_number=page.page_number,
                    page_index=page.index,
                    line_number=line_number,
                    text=text,
                )
            )
    return flattened


def _detect_nature_heading(lines: list[StructuredLine], index: int) -> tuple[str, int] | None:
    for span in (2, 1):
        if index + span > len(lines):
            continue
        candidate_lines = [lines[index + offset].text for offset in range(span)]
        if not all(looks_like_upper_heading(line) for line in candidate_lines):
            continue
        joined = normalize_official_label(join_wrapped_lines(candidate_lines))
        mapped = NATURE_SECTION_MAP.get(joined)
        if mapped:
            return mapped, span
    return None


def _detect_authority_heading(
    lines: list[StructuredLine], index: int
) -> tuple[dict[str, str], int] | None:
    for span in (3, 2, 1):
        if index + span > len(lines):
            continue
        candidate_lines = [lines[index + offset].text for offset in range(span)]
        if not all(looks_like_upper_heading(line) for line in candidate_lines):
            continue
        joined = join_wrapped_lines(candidate_lines)
        authority = find_official_authority(joined)
        if authority:
            return authority, span
    return None


def _should_skip_line(text: str) -> bool:
    normalized = normalize_official_label(text)
    if not normalized:
        return True
    if normalized.startswith("JOURNAL OFFICIEL DE LA REPUBLIQUE ALGERIENNE"):
        return True
    if is_separator_line(text):
        return True
    return False


def parse_structured_issue(text: str) -> StructuredIssue:
    pages = build_issue_pages(text)
    body_pages = [page for page in pages if page.zone == "body"]
    flat_lines = _flatten_body_lines(body_pages)
    journal_number, publication_date = extract_issue_metadata(text)

    events: list[StructuralEvent] = []
    blocks: list[StructuredBlock] = []
    context = StructuralContext()
    current_block: StructuredBlock | None = None

    def flush_block() -> None:
        nonlocal current_block
        if current_block and current_block.title.strip():
            blocks.append(current_block)
        current_block = None

    index = 0
    while index < len(flat_lines):
        line = flat_lines[index]
        text_line = line.text

        if _should_skip_line(text_line):
            index += 1
            continue

        nature_heading = _detect_nature_heading(flat_lines, index)
        if nature_heading:
            heading_label, span = nature_heading
            flush_block()
            context = StructuralContext(nature_section=heading_label)
            events.append(
                StructuralEvent(
                    event_type="nature_heading",
                    page_number=line.page_number,
                    line_number=line.line_number,
                    text=join_wrapped_lines(
                        [flat_lines[index + offset].text for offset in range(span)]
                    ),
                    value=heading_label,
                )
            )
            index += span
            continue

        authority_heading = _detect_authority_heading(flat_lines, index)
        if authority_heading:
            authority_entry, span = authority_heading
            flush_block()
            sector_entry = map_institution_to_sector(authority_entry["label"])
            context = replace(
                context,
                authority_label=authority_entry["label"],
                authority_key=authority_entry["key"],
                sector_label=sector_entry["label"] if sector_entry else None,
                sector_key=sector_entry["key"] if sector_entry else None,
            )
            events.append(
                StructuralEvent(
                    event_type="authority_heading",
                    page_number=line.page_number,
                    line_number=line.line_number,
                    text=join_wrapped_lines(
                        [flat_lines[index + offset].text for offset in range(span)]
                    ),
                    value=authority_entry["label"],
                )
            )
            index += span
            continue

        if is_probable_title_start(text_line):
            flush_block()
            title_lines, consumed = extract_title_lines(
                [structured_line.text for structured_line in flat_lines],
                index,
            )
            current_block = StructuredBlock(
                title_lines=title_lines,
                context=replace(context),
                page_start=line.page_number,
                page_end=line.page_number,
            )
            events.append(
                StructuralEvent(
                    event_type="title_start",
                    page_number=line.page_number,
                    line_number=line.line_number,
                    text=current_block.title,
                    value=current_block.title,
                )
            )
            index += consumed
            continue

        if current_block is not None:
            current_block.body_lines.append(text_line)
            current_block.page_end = line.page_number

            if is_signature_line(text_line):
                events.append(
                    StructuralEvent(
                        event_type="signature_line",
                        page_number=line.page_number,
                        line_number=line.line_number,
                        text=text_line,
                    )
                )

        index += 1

    flush_block()

    return StructuredIssue(
        journal_number=journal_number,
        publication_date=publication_date,
        pages=pages,
        body_pages=body_pages,
        events=events,
        blocks=blocks,
    )
