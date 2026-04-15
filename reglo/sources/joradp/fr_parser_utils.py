import re
import unicodedata
from typing import Optional, Tuple


def extract_nature_reference_date(
    title: str,
) -> Tuple[Optional[str], Optional[str], Optional[str]]:
    """Extract:
    - nature (Décret, Arrêté, Décision...)
    - reference (24-57)
    - date (23 janvier 2024)
    """

    # Nature = first words before "n°"
    nature_match = re.match(r"^(.*?)\s+n°", title, re.IGNORECASE)
    nature = nature_match.group(1).strip() if nature_match else None

    # Reference = after n°
    ref_match = re.search(r"n°\s*([A-Za-z0-9.\-\/]+)", title)
    reference = ref_match.group(1).strip() if ref_match else None

    # Date = after "du"
    date_match = re.search(r"du\s+(.+)$", title, re.IGNORECASE)
    date = date_match.group(1).strip() if date_match else None

    return nature, reference, date


def normalize_title_for_search(title: str) -> str:
    """Make title simpler for search:
    - lowercase
    - remove extra spaces
    - remove accents
    """

    text = title.lower().strip()

    text = " ".join(text.split())

    text = unicodedata.normalize("NFD", text)
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Mn")

    return text


def extract_issue_metadata(text: str) -> tuple[str | None, str | None]:
    """Extract issue-level metadata from the full journal text:
    - journal number
    - publication date
    """

    journal_match = re.search(r"N[°º]\s*([0-9]+)", text)
    journal_number = journal_match.group(1) if journal_match else None

    date_match = re.search(
        r"Correspondant au\s+([0-9]{1,2}\s+\w+\s+[0-9]{4})", text, re.IGNORECASE
    )
    publication_date = date_match.group(1).strip() if date_match else None

    return journal_number, publication_date
