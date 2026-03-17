import time
from pathlib import Path

from ...pipeline.downloader import ExistenceCheckError, download_pdf, url_exists
from ...pipeline.extractor import extract_text, requires_ocr
from ...pipeline.ocr import ocr_pdf
from ...pipeline.storage import build_raw_path, build_text_path, save_text

LANGUAGE_CONFIG = {
    "ar": {"folder": "jo-arabe", "prefix": "A", "extension": ".pdf"},
    "fr": {"folder": "jo-FRANCAIS", "prefix": "F", "extension": ".pdf"},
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


def find_latest_issue(
    year: int,
    language: str = "ar",
    start_from: int = 200,
    headers: dict | None = None,
    delay: float = 0.5,
) -> int | None:
    if headers is None:
        headers = {"User-Agent": "Mozilla/5.0"}

    low = 1
    high = start_from
    latest = None

    try:
        while low <= high:
            mid = (low + high) // 2
            url = generate_url(year, mid, language)

            print(
                f"[find_latest_issue] Checking issue {mid:03} "
                f"(low={low}, high{high} -> {url})\n"
            )

            exists = url_exists(url, headers=headers)

            if exists:
                print(f"\n[find_latest_issue] Issue {mid:03}: EXISTS")
                latest = mid
                low = mid + 1
            else:
                print(f"\n[find_latest_issue] Issue {mid:03}: NOT FOUND")
                high = mid - 1

            print("-" * 100)

            time.sleep(delay)

    except ExistenceCheckError as e:
        print(f"\n[find_latest_issue] Aborted: {e}")

    return latest


def fetch_issue(
    year: int,
    number: int,
    language: str = "ar",
    base_dir: Path = Path("data/joradp"),
    headers: dict | None = None,
    skip_existing: bool = True,
    ocr_mode: str = "ask",
):
    url = generate_url(year, number, language)
    raw_path = build_raw_path(year, number, language, base_dir)
    text_path = build_text_path(year, number, language, base_dir)

    if headers is None:
        headers = {"User-Agent": "Mozilla/5.0"}

    if skip_existing and raw_path.exists():
        extraction_result = extract_text(raw_path)
        needs_ocr = requires_ocr(raw_path)
        ocr_used = False

        final_text = extraction_result.text if extraction_result.success else ""

        if final_text:
            save_text(final_text, text_path)

        return {
            "downloaded": False,
            "already_exists": True,
            "url": url,
            "path": str(raw_path),
            "text_path": str(text_path),
            "text_length": len(final_text),
            "requires_ocr": needs_ocr,
            "ocr_used": ocr_used,
            "extraction_success": extraction_result.success,
            "extraction_error": extraction_result.error,
            "download_error": None,
            "status_code": None,
        }

    download_result = download_pdf(url, raw_path, headers)

    if not download_result.success:
        return {
            "downloaded": False,
            "already_exists": False,
            "url": url,
            "path": str(raw_path),
            "text_path": str(text_path),
            "text_length": 0,
            "requires_ocr": False,
            "ocr_used": False,
            "extraction_success": False,
            "extraction_error": None,
            "download_error": download_result.error,
            "status_code": download_result.status_code,
        }

    extraction_result = extract_text(raw_path)
    needs_ocr = requires_ocr(raw_path)
    ocr_used = False

    final_text = extraction_result.text if extraction_result.success else ""

    if needs_ocr:
        if ocr_mode == "auto":
            print("Running OCR...")
            final_text = ocr_pdf(raw_path, language=language)
            ocr_used = True

        elif ocr_mode == "ask":
            answer = input("OCR detected. Run OCR? (y/n): ").strip().lower()
            if answer == "y":
                print("Running OCR...")
                final_text = ocr_pdf(raw_path, language=language)
                ocr_used = True

    if final_text:
        save_text(final_text, text_path)

    return {
        "downloaded": True,
        "already_exists": False,
        "url": url,
        "path": str(raw_path),
        "text_path": str(text_path),
        "text_length": len(final_text),
        "requires_ocr": needs_ocr,
        "ocr_used": ocr_used,
        "extraction_success": extraction_result.success,
        "extraction_error": extraction_result.error,
        "download_error": None,
        "status_code": 200,
    }
