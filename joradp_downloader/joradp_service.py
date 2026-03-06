from pathlib import Path

from .downloader import download_pdf
from .extractor import extract_text


def generate_url(year: int, number: int) -> str:
    """Generate JORADP PDF URL from year and number"""
    # Format: https://www.joradp.dz/FTP/jo-arabe/'year'/A'year''number'.PDF
    # year: 1964-now
    # number should be 3 digits
    number_str = f"{number:03d}"
    return f"https://www.joradp.dz/FTP/jo-arabe/{year}/A{year}{number_str}.pdf"


def download_issue(year: int, number: int):

    url = generate_url(year, number)

    path = Path(f"data/raw_joradp/{year}/A{year}{number:03d}.pdf")

    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; 64x)"}

    success = download_pdf(url, path, headers)

    if not success:
        return None

    text = extract_text(path)

    return {
        "year": year,
        "number": number,
        "path": str(path),
        "text_length": len(text),
    }
