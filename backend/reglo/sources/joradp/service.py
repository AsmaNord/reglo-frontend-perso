from __future__ import annotations

import time
from pathlib import Path
from typing import Any

from reglo.pipeline.downloader import ExistenceCheckError, download_pdf, url_exists
from reglo.pipeline.extractor import extract_text, requires_ocr
from reglo.pipeline.ocr import ocr_pdf
from reglo.pipeline.storage import build_raw_path, build_text_path, save_text
from reglo.sources.joradp.fr_pipeline import build_records_from_issue_text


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
            exists = url_exists(url, headers=headers)

            if exists:
                latest = mid
                low = mid + 1
            else:
                high = mid - 1

            time.sleep(delay)

    except ExistenceCheckError:
        return latest

    return latest


def _serialize_record(record: Any) -> dict:
    if hasattr(record, "model_dump"):
        return record.model_dump()
    if hasattr(record, "dict"):
        return record.dict()
    return dict(record)


def _parse_issue_text(
    text: str, year: int, language: str
) -> tuple[list[dict], str | None]:
    if language != "fr" or not text:
        return [], None

    try:
        records = build_records_from_issue_text(text=text, issue_year=year)
    except Exception as exc:
        return [], str(exc)

    return [_serialize_record(record) for record in records], None


def _result_payload(
    *,
    year: int,
    number: int,
    downloaded: bool,
    already_exists: bool,
    url: str,
    raw_path: Path,
    text_path: Path,
    text: str,
    requires_ocr_value: bool,
    ocr_used: bool,
    extraction_success: bool,
    extraction_error: str | None,
    download_error: str | None,
    status_code: int | None,
    parsed_records: list[dict] | None = None,
    parse_error: str | None = None,
) -> dict:
    parsed_records = parsed_records or []
    return {
        "year": year,
        "issue_number": number,
        "downloaded": downloaded,
        "already_exists": already_exists,
        "url": url,
        "path": str(raw_path),
        "text_path": str(text_path),
        "text": text,
        "text_length": len(text),
        "requires_ocr": requires_ocr_value,
        "ocr_used": ocr_used,
        "extraction_success": extraction_success,
        "extraction_error": extraction_error,
        "download_error": download_error,
        "status_code": status_code,
        "parsed_records": parsed_records,
        "parsed_record_count": len(parsed_records),
        "parse_error": parse_error,
    }


def fetch_issue(
    year: int,
    number: int,
    language: str = "ar",
    base_dir: Path = Path("data/joradp"),
    headers: dict | None = None,
    skip_existing: bool = True,
    ocr_mode: str = "ask",
) -> dict:
    url = generate_url(year, number, language)
    raw_path = build_raw_path(year, number, language, base_dir)
    text_path = build_text_path(year, number, language, base_dir)

    if headers is None:
        headers = {"User-Agent": "Mozilla/5.0"}

    if skip_existing and raw_path.exists():
        extraction_result = extract_text(raw_path)
        needs_ocr = requires_ocr(raw_path)
        final_text = extraction_result.text if extraction_result.success else ""
        parsed_records, parse_error = _parse_issue_text(final_text, year, language)

        if final_text:
            save_text(final_text, text_path)

        return _result_payload(
            year=year,
            number=number,
            downloaded=False,
            already_exists=True,
            url=url,
            raw_path=raw_path,
            text_path=text_path,
            text=final_text,
            requires_ocr_value=needs_ocr,
            ocr_used=False,
            extraction_success=extraction_result.success,
            extraction_error=extraction_result.error,
            download_error=None,
            status_code=None,
            parsed_records=parsed_records,
            parse_error=parse_error,
        )

    download_result = download_pdf(url, raw_path, headers)

    if not download_result.success:
        return _result_payload(
            year=year,
            number=number,
            downloaded=False,
            already_exists=False,
            url=url,
            raw_path=raw_path,
            text_path=text_path,
            text="",
            requires_ocr_value=False,
            ocr_used=False,
            extraction_success=False,
            extraction_error=None,
            download_error=download_result.error,
            status_code=download_result.status_code,
        )

    extraction_result = extract_text(raw_path)
    needs_ocr = requires_ocr(raw_path)
    ocr_used = False

    final_text = extraction_result.text if extraction_result.success else ""

    if needs_ocr:
        if ocr_mode == "auto":
            final_text = ocr_pdf(raw_path, language=language)
            ocr_used = True

        elif ocr_mode == "ask":
            answer = input("OCR detected. Run OCR? (y/n): ").strip().lower()
            if answer == "y":
                final_text = ocr_pdf(raw_path, language=language)
                ocr_used = True

    parsed_records, parse_error = _parse_issue_text(final_text, year, language)

    if final_text:
        save_text(final_text, text_path)

    return _result_payload(
        year=year,
        number=number,
        downloaded=True,
        already_exists=False,
        url=url,
        raw_path=raw_path,
        text_path=text_path,
        text=final_text,
        requires_ocr_value=needs_ocr,
        ocr_used=ocr_used,
        extraction_success=extraction_result.success,
        extraction_error=extraction_result.error,
        download_error=None,
        status_code=200,
        parsed_records=parsed_records,
        parse_error=parse_error,
    )
