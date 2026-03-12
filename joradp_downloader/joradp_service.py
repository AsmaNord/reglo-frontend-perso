from pathlib import Path

from .downloader import download_pdf, url_exists
from .extractor import extract_text, requires_ocr

LANGUAGE_CONFIG = {
    "ar": {"folder": "jo-arabe", "prefix": "A", "extension": ".pdf"},
    "fr": {"folder": "jo-FRANCAIS", "prefix": "F", "extension": ".PDF"},
}


def generate_url(year: int, number: int, language: str = "ar") -> str:
    if language not in LANGUAGE_CONFIG:
        raise ValueError("language must be 'ar' or 'fr'")

    config = LANGUAGE_CONFIG[language]
    issue = f"{number:03d}"
    return (
        f"https://www.joradp.dz/FTP/{config['folder']}/"
        f"{year}/{config['prefix']}{year}{issue}{config['extension']}"
    )


def build_output_path(year: int, number: int, language: str, base_dir: Path) -> Path:
    prefix = LANGUAGE_CONFIG[language]["prefix"]
    extension = LANGUAGE_CONFIG[language]["extension"].lower()
    filename = f"{prefix}{year}{number:03d}{extension}"
    return base_dir / language / str(year) / filename


def find_latest_issue(
    year: int,
    language: str = "ar",
    start_from: int = 300,
    headers: dict | None = None,
) -> int | None:

    if headers is None:
        headers = {"User-Agent": "Mozilla/5.0"}

    for number in range(start_from, 0, -1):
        url = generate_url(year, number, language)

        if url_exists(url, headers=headers):
            return number

    return None


def fetch_issue(
    year: int,
    number: int,
    language: str = "ar",
    base_dir: Path = Path("data/raw_joradp"),
    headers: dict | None = None,
    skip_existing: bool = True,
):
    url = generate_url(year, number, language)
    path = build_output_path(year, number, language, base_dir)

    if skip_existing and path.exists():
        text = extract_text(path)
        return {
            "downloaded": False,
            "already_exists": True,
            "url": url,
            "path": str(path),
            "text_length": len(text),
        }

    if headers is None:
        headers = {"User-Agent": "Mozilla/5.0"}

    success = download_pdf(url, path, headers)
    if not success:
        return {
            "downloaded": False,
            "already_exists": False,
            "url": url,
            "path": str(path),
            "text_length": 0,
        }

    text = extract_text(path)
    return {
        "downloaded": True,
        "already_exists": False,
        "url": url,
        "path": str(path),
        "text_length": len(text),
        "requires_ocr": requires_ocr(path),
    }
