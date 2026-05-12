from __future__ import annotations

import re
from collections import Counter
from typing import Optional, Tuple

from reglo.sources.joradp.official_vocab import (
    OFFICIAL_NATURES,
    find_ministry_mentioned_in_text,
    find_official_authority,
    find_official_nature,
    infer_sector_from_authority_label,
    normalize_official_label,
)

TITLE_START_RE = re.compile(
    r"^(LOI(?: ORGANIQUE)?|ORDONNANCE|DECRET(?: PRESIDENTIEL| EXECUTIF| LEGISLATIF)?S?|ARRETE(?: INTERMINISTERIEL)?S?|DECISION(?: CONJOINTE| INTER)?S?|AVIS|PROCLAMATION|REGLEMENT|RESOLUTION)\b"
)
TITLE_OBJECT_RE = re.compile(
    r"\b(portant|fixant|relatif(?:s|ves)? a|modifiant|completant|mettant fin|nommant|portant nomination|portant ratification|instituant|creant|determinant|approuvant)\b",
    re.IGNORECASE,
)
SECTION_HEADING_LABELS = {
    "LOIS",
    "DECRETS",
    "DECISIONS INDIVIDUELLES",
    "ARRETES, DECISIONS ET AVIS",
    "CONVENTIONS ET ACCORDS INTERNATIONAUX",
}


def cleanup_line(line: str) -> str:
    text = line.replace("\x0c", " ").replace("’", "'").replace("`", "'").strip()
    text = re.sub(r"[ \t]+", " ", text)
    if re.fullmatch(r"(?:[A-Z]\s+){2,}[A-Z]", text):
        text = text.replace(" ", "")
    return text


def join_wrapped_lines(lines: list[str]) -> str:
    parts: list[str] = []
    for raw_line in lines:
        line = cleanup_line(raw_line)
        if not line:
            continue
        if parts and parts[-1].endswith("-"):
            parts[-1] = parts[-1][:-1] + line
        else:
            parts.append(line)
    joined = " ".join(parts)
    joined = re.sub(r"\.{4,}", "", joined)
    joined = re.sub(r"\s+([,.;:])", r"\1", joined)
    joined = re.sub(r"\(\s+", "(", joined)
    joined = re.sub(r"\s+\)", ")", joined)
    joined = re.sub(r"\s{2,}", " ", joined)
    return joined.strip()


def normalize_title_for_search(title: str) -> str:
    return normalize_official_label(title).lower()


def extract_issue_metadata(text: str) -> tuple[str | None, str | None]:
    journal_number = None
    publication_date = None

    journal_match = re.search(r"N[°º]\s*(\d+)", text)
    if journal_match:
        journal_number = journal_match.group(1)

    date_match = re.search(
        r"correspondant au\s+(\d{1,2}\s+[A-Za-zA-ZÉÈÊÀÙÂÎÔÛÇéèêàùâîôûç]+\s+\d{4})",
        text,
        re.IGNORECASE,
    )
    if date_match:
        publication_date = date_match.group(1).strip()
    else:
        fallback_date_match = re.search(
            r"(\d{1,2}\s+[A-Za-zA-ZÉÈÊÀÙÂÎÔÛÇéèêàùâîôûç]+\s+\d{4})",
            text,
            re.IGNORECASE,
        )
        if fallback_date_match:
            publication_date = fallback_date_match.group(1).strip()

    return journal_number, publication_date


def clean_french_legal_block(block: str) -> str:
    text = block.replace("\r\n", "\n").replace("\r", "\n").replace("\x0c", "\n")
    text = re.sub(r"\n{3,}", "\n\n", text)
    text = re.sub(r"[ \t]+", " ", text)
    return text.strip()


def is_separator_line(line: str) -> bool:
    return bool(re.fullmatch(r"[-—H ]{4,}", cleanup_line(line)))


def is_signature_line(line: str) -> bool:
    normalized = normalize_official_label(line)
    return normalized.startswith(
        (
            "LE PRESIDENT DE LA REPUBLIQUE",
            "LE PREMIER MINISTRE",
            "LE CHEF DU GOUVERNEMENT",
            "LE MINISTRE",
            "ET LE MINISTRE",
            "LE WALI",
            "LES MINISTRES",
        )
    )


def is_probable_title_start(line: str) -> bool:
    first_alpha = next((character for character in line if character.isalpha()), "")
    if first_alpha and not first_alpha.isupper():
        return False

    normalized = normalize_official_label(line)
    if not normalized:
        return False
    if normalized in SECTION_HEADING_LABELS:
        return False
    if not TITLE_START_RE.match(normalized):
        return False
    return "DU " in normalized or "N°" in normalized or "Nº" in normalized


def looks_like_upper_heading(line: str) -> bool:
    text = cleanup_line(line)
    if not text:
        return False
    normalized = normalize_official_label(text)
    if normalized.startswith("ARTICLE") or normalized.startswith("ART."):
        return False
    if is_probable_title_start(text) or is_signature_line(text):
        return False
    return text == text.upper() and len(normalized.split()) >= 1


def extract_title_lines(lines: list[str], start_index: int) -> tuple[list[str], int]:
    title_lines: list[str] = [cleanup_line(lines[start_index])]
    index = start_index + 1

    while index < len(lines):
        candidate = cleanup_line(lines[index])
        if not candidate:
            break
        if is_separator_line(candidate) or is_signature_line(candidate):
            break
        previous = title_lines[-1].rstrip()
        previous_normalized = normalize_official_label(previous)
        if (
            is_probable_title_start(candidate)
            and candidate != title_lines[0]
            and not previous_normalized.endswith(
                (" LE", " LA", " L'", " DU", " DE", " DES", " D'")
            )
        ):
            break
        if looks_like_upper_heading(candidate) and title_lines[-1].endswith("."):
            break

        title_lines.append(candidate)
        index += 1

        if candidate.endswith(".") and len(title_lines) >= 1:
            break

    return title_lines, index - start_index


def extract_nature_reference_date(
    title: str,
) -> Tuple[Optional[dict[str, str]], Optional[str], Optional[str]]:
    normalized_title = normalize_official_label(title)
    nature_entry = None

    def _nature_variants(raw_label: str) -> list[str]:
        normalized = normalize_official_label(raw_label)
        variants = {normalized}
        plural_map = {
            "LOI": "LOIS",
            "DECRET": "DECRETS",
            "DECRET EXECUTIF": "DECRETS EXECUTIFS",
            "DECRET PRESIDENTIEL": "DECRETS PRESIDENTIELS",
            "ARRETE": "ARRETES",
            "ARRETE INTER": "ARRETES INTER",
            "ARRETE INTERMINISTERIEL": "ARRETES INTERMINISTERIELS",
            "DECISION": "DECISIONS",
            "DECISION CONJOINTE": "DECISIONS CONJOINTES",
            "DECISION INTER": "DECISIONS INTER",
            "ORDONNANCE": "ORDONNANCES",
            "AVIS": "AVIS",
            "RESOLUTION": "RESOLUTIONS",
        }
        plural = plural_map.get(normalized)
        if plural:
            variants.add(plural)
        return sorted(variants, key=len, reverse=True)

    candidates: list[tuple[str, dict[str, str]]] = []
    for entry in OFFICIAL_NATURES:
        for raw_label in [entry["label"], *entry["aliases"]]:
            for variant in _nature_variants(raw_label):
                candidates.append((variant, entry))
    candidates.sort(key=lambda item: len(item[0]), reverse=True)

    for normalized_candidate, entry in candidates:
        if normalized_title.startswith(normalized_candidate):
            nature_entry = entry
            break

    if not nature_entry:
        explicit_nature = find_official_nature(title)
        if explicit_nature:
            nature_entry = explicit_nature

    reference = None
    ref_match = re.search(r"n[°º]\s*([A-Za-z0-9.\-/]+)", title, re.IGNORECASE)
    if ref_match:
        reference = ref_match.group(1).strip()

    text_date = None
    date_match = re.search(
        r"\bdu\s+(.+?)(?=\s+(?:portant|fixant|relatif|modifiant|completant|mettant|nommant|creant|instituant|approuvant|determinant)\b)",
        title,
        re.IGNORECASE,
    )
    if date_match:
        text_date = date_match.group(1).strip()

    return nature_entry, reference, text_date


def extract_signatory_authority(lines: list[str]) -> dict[str, str] | None:
    for line in lines[:10]:
        normalized = normalize_official_label(line)
        if normalized.startswith("LE PRESIDENT DE LA REPUBLIQUE"):
            return find_official_authority("PRESIDENCE DE LA REPUBLIQUE")
        if normalized.startswith("LE PREMIER MINISTRE") or normalized.startswith(
            "LE CHEF DU GOUVERNEMENT"
        ):
            return find_official_authority("PREMIER MINISTRE")

        authority = find_ministry_mentioned_in_text(line)
        if authority:
            return authority

    return None


def extract_explicit_authority_from_text(
    title: str, body_lines: list[str]
) -> dict[str, str] | None:
    explicit = find_ministry_mentioned_in_text(title)
    if explicit:
        return explicit

    authority_from_signature = extract_signatory_authority(body_lines)
    if authority_from_signature:
        return authority_from_signature

    return None


def map_institution_to_sector(institution: str | None) -> Optional[dict[str, str]]:
    if not institution:
        return None
    return infer_sector_from_authority_label(institution)


def extract_keywords_from_text(
    title: str, raw_text: str, max_keywords: int = 12
) -> list[str]:
    stop_words = {
        "de",
        "du",
        "des",
        "la",
        "le",
        "les",
        "et",
        "ou",
        "au",
        "aux",
        "en",
        "sur",
        "par",
        "pour",
        "dans",
        "avec",
        "une",
        "un",
        "ce",
        "cette",
        "ces",
        "d",
        "l",
        "n",
        "correspondant",
        "portant",
        "relative",
        "journal",
        "officiel",
        "republique",
        "algerienne",
        "article",
        "chapitre",
        "decret",
        "decrets",
        "arrete",
        "arretes",
        "decision",
        "decisions",
        "loi",
        "lois",
    }

    corpus = f"{title}\n{raw_text}"
    normalized = normalize_official_label(corpus).lower()
    words = re.findall(r"[a-zA-Z0-9]{3,}", normalized)
    filtered = [word for word in words if word not in stop_words and not word.isdigit()]
    counts = Counter(filtered)
    return [word for word, _ in counts.most_common(max_keywords)]
