import re
from typing import List, Tuple


PageEntry = Tuple[int | None, str]


def _normalize_page_text(text: str) -> str:
    text = text.replace("\r\n", "\n").replace("\r", "\n")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def split_issue_into_pages(text: str) -> List[PageEntry]:
    """Split one extracted JORADP issue text into logical pages
    Returns:
     List of tuples: (page_number_or_none, page_text)
    """

    normalized = text.replace("\r\n", "\n").replace("\r", "\n")

    page_start_re = re.compile(
        r"(?=JOURNAL OFFICIEL DE LA REPUBLIQUE ALGERIENNE N[°º]\s*\d+\n"
        r".+\n"
        r".+\n"
        r"\d{1,3}\n)",
        re.IGNORECASE,
    )

    matches = list(page_start_re.finditer(normalized))

    if not matches:
        return [(None, _normalize_page_text(normalized))]

    pages: List[PageEntry] = []

    first_start = matches[0].start()
    first_chunk = normalized[:first_start].strip()
    if first_chunk:
        pages.append((1, _normalize_page_text(first_chunk)))

    for i, match in enumerate(matches):
        start = match.start()
        end = matches[i + 1].start() if i + 1 < len(matches) else len(normalized)

        chunk = normalized[start:end].strip()

        lines = [line.strip() for line in chunk.splitlines() if line.strip()]
        page_number = None

        if len(lines) >= 4 and lines[3].isdigit():
            page_number = int(lines[3])

        pages.append((page_number, _normalize_page_text(chunk)))

    return pages


def classify_page(page_text: str) -> str:
    """Classify one page as:
    - cover
    - sommaire
    - body
    """

    text = page_text.upper()

    cover_score = 0
    sommaire_score = 0
    body_score = 0

    if "ABONNEMENT" in text:
        cover_score += 3
    if "IMPRIMERIE OFFICIEL" in text:
        cover_score += 3
    if "DIRECTION ET REDACTION" in text:
        cover_score += 2
    if "SECRETARIAT GENERAL" in text:
        cover_score += 2
    if "WWW.JORADP.DZ" in text:
        cover_score += 2
    if "TARIF DES INSERTIONS" in text:
        cover_score += 2

    if "SOMMAIRE" in text:
        sommaire_score += 4
    if "SOMMAIRE (SUITE)" in text:
        sommaire_score += 4
    if "LOIS" in text and "DECRETS" in text:
        sommaire_score += 1
    if "ARRETES, DESCISIONS ET AVIS" in text:
        sommaire_score += 2
    if re.search(r"\.{10,}", page_text):
        sommaire_score += 3
    if len(re.findall(r"^\s*\d{1,3}\s*$", page_text, flags=re.MULTILINE)) >= 5:
        sommaire_score += 2

    if "ARTICLE 1ER" in text or "ART. 1ER" in text or "ART. 1." in text:
        body_score += 4
    if "VU LA CONSTITUTION" in text:
        body_score += 3
    if "LE PRESIDENT DE LA REPUBLIQUE" in text:
        body_score += 3
    if "PROMULGUE LA LOI DONT LA TENEUR SUIT" in text:
        body_score += 3
    if "APRES ADOPTION PAR LE PARLEMENT" in text:
        body_score += 2
    if "CHAPITRE" in text:
        body_score += 1
    if len(re.findall(r"\bART\.\s*\d+", text)) >= 2:
        body_score += 2

    if cover_score >= max(sommaire_score, body_score) and cover_score >= 3:
        return "cover"

    if sommaire_score >= max(cover_score, body_score) and sommaire_score >= 3:
        return "sommaire"

    return "body"


def extract_body_pages(text: str) -> List[PageEntry]:
    """Return only body pages from one extracted issue text"""

    pages = split_issue_into_pages(text)

    body_pages: List[PageEntry] = []
    for page_number, page_text in pages:
        page_type = classify_page(page_text)
        if page_type == "body":
            body_pages.append((page_number, page_text))

    return body_pages
