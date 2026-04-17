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


def extract_page_from_block(block: str) -> int | None:
    """Extract page number from a legal block.
    Exemple inside block:
    JOURNAL OFFICIEL DE LA REPUBLIQUE ALGERIENNE N° 05
    26 Rajab 1446
    46 janvier 2025
    4
    """

    lines = [line.strip() for line in block.splitlines() if line.strip()]

    for i, line in enumerate(lines):
        if "JOURNAL OFFICIEL DE LA REPUBLIQUE ALGERIENNE" in line:
            for next_line in lines[i + 1 : i + 6]:
                if next_line.isdigit():
                    return int(next_line)

    return None


def extract_page_positions(text: str) -> list[tuple[int, int]]:
    """Find page numbers and their positions in the full text.
    Return list of (page_number, index_in_text)
    """

    results = []

    for match in re.finditer(r"\n(\d{1,3})\nJOURNAL OFFICIEL", text):
        page = int(match.group(1))
        pos = match.start()
        results.append((page, pos))

    return results


def clean_french_legal_block(block: str) -> str:
    """Light cleanup for French legal text blocks.
    Keeps content, removes visual noise.
    """

    text = block

    # remove long dotted lines
    text = re.sub(r"\.{5,}", " ", text)

    # remove repeated spaces and tabs
    text = re.sub(r"[ \t]+", " ", text)

    # join broken lines carefully
    text = re.sub(r"\n+", "\n", text)

    return text.strip()


def extract_institution_headings(text: str) -> list[tuple[str, int]]:
    """Extract institution or ministry headings and their positions in the full text.
    Exemple headings:
    - COUR CONSTITUTIONNELE
    - MINISTERE DES FINANCES
    - CONSEIL NATIONAL ECONOMIQUE, SOCIAL ET ENVIRONNEMENTAL
    """

    results = []
    pattern = re.compile(
        r"\n([A-ZÉÈÀÙÂÊÎÔÛÇ' ,\-]{5,})\n",
        re.MULTILINE,
    )

    stop_words = {
        "JOURNAL OFFICIEL",
        "SOMMAIRE",
        "DECRETS",
        "ARRETES, DESICIONS ET AVIS",
        "DESICIONS ET AVIS",
        "CONVENTIONS ET ACCORDS INTERNATIONAUX",
    }

    for match in pattern.finditer(text):
        heading = match.group(1).strip()

        if heading in stop_words:
            continue

        if len(heading.split()) < 2:
            continue

        results.append((heading, match.start()))

    return results


def map_institution_to_sector(institution: str | None) -> str | None:
    """Map institution or ministry to a prototype sector."""

    if not institution:
        return None

    text = institution.lower()

    if any(
        key in text
        for key in [
            "présidence",
            "cour constitutionnelle",
            "cour des comptes",
            "protection des données",
            "transparence",
            "migistrature",
            "élections",
            "parlement",
            "défence",
            "justice",
        ]
    ):
        return "SOUVERAINETE"

    if any(
        key in text
        for key in [
            "finances",
            "banque",
            "industrie",
            "commerce",
            "energie",
            "mines",
        ]
    ):
        return "FINANCES_ET_ECONOMIE"

    if any(
        key in text
        for key in [
            "poste",
            "télécommunications",
            "travaux publics",
            "transport",
            "hydraulique",
            "agriculture",
            "pêche",
        ]
    ):
        return "INFRASTRUCTURES_DE_BASE"

    if any(
        key in text
        for key in [
            "habitat",
            "urbanisme",
            "tourisme",
            "artisanat",
            "environnement",
        ]
    ):
        return "SERVICES"

    if any(
        key in text
        for key in [
            "education",
            "enseignement supérieur",
            "culture",
            "communication",
            "formation",
            "wakfs",
            "affaires religieuses",
        ]
    ):
        return "EDUCATION_ET_CULTURE"

    if any(
        key in text
        for key in [
            "travail",
            "emploi",
            "sécurité sociale",
            "santé",
            "solidarité",
            "start-up",
            "micro-entreprises",
            "moujahidine",
        ]
    ):
        return "AFFAIRES_SOCIALES"

    return None


def extract_keywords_from_text(
    title: str, raw_text: str, max_keywords: int = 12
) -> list[str]:
    """Extract simple keywords from title + text.
    Prototype version:
    - lowercase
    - remove very short words
    - remove common stopwords
    - keep most repeatead useful words
    """

    stopwords = {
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
        "un",
        "une",
        "en",
        "à",
        "a",
        "par",
        "pour",
        "sur",
        "dans",
        "ce",
        "cet",
        "cette",
        "ces",
        "il",
        "elle",
        "ils",
        "elles",
        "du",
        "au",
        "aux",
        "d",
        "l",
        "n",
        "journal",
        "officiel",
        "république",
        "algérienne",
        "correspondant",
        "article",
        "articles",
        # legal noise
        "décision",
        "décret",
        "arrêté",
        "loi",
        "ordonnance",
        "journal",
        "officiel",
        "république",
        "algérienne",
        # useless verbs / connectors
        "portant",
        "relative",
        "modifiée",
        "complétée",
        "correspondant",
        # dates
        "janvier",
        "février",
        "mars",
        "avril",
        "mai",
        "juin",
        "juillet",
        "août",
        "septembre",
        "octobre",
        "noembre",
        "décembre",
        "rajab",
        "safar",
    }

    text = f"{title} {raw_text}".lower()
    words = re.findall(r"[a-zA-ZÀ-ÿ\-']{3,}", text)

    counts = {}
    for word in words:
        if word in stopwords:
            continue
        counts[word] = counts.get(word, 0) + 1

    sorted_words = sorted(counts.items(), key=lambda item: item[1], reverse=True)

    return [word for word, _ in sorted_words[:max_keywords]]
