import json
import time
from pathlib import Path

import fitz  # PuMuPdf
import httpx


def generate_url(year: int, number: int) -> str:
    """Generate JORADP PDF URL from year and number"""
    # Format: https://www.joradp.dz/FTP/jo-arabe/'year'/A'year''number'.PDF
    # year: 1964-now
    # number should be 3 digits
    number_str = f"{number:03d}"
    return f"https://www.joradp.dz/FTP/jo-arabe/{year}/A{year}{number_str}.pdf"


def download_pdf(url: str, save_path: Path, headers: dict) -> bool:
    """Download PDF, return True if success"""
    try:
        response = httpx.get(url, headers=headers, timeout=30)

        if response.status_code != 200:
            print(f"Status {response.status_code}: {url}")
            return False

        save_path.parent.mkdir(parents=True, exist_ok=True)
        save_path.write_bytes(response.content)

        print(f"Saved: {save_path.name} ({len(response.content)} bytes)")
        return True

    except httpx.TimeoutException:
        print(f"Timeout: {url}")
        return False

    except Exception as e:
        print(f"Error: {e}")
        return False


def extract_text(pdf_path: Path) -> str:
    """Extract text from PDF using PyMuPDF"""
    try:
        doc = fitz.open(pdf_path)

        full_text = ""
        for page_num in range(len(doc)):
            page = doc[page_num]
            text = page.get_text()
            if text is None:
                text = ""
            text = str(text)
            full_text += f"\n\n--- Page {page_num + 1} ---\n\n"
            full_text += text

        doc.close()

        print(f"Extracted {len(full_text)} charachters from {pdf_path.name}")
        return full_text

    except Exception as e:
        print(f"Error extracting {pdf_path}: {e}")
        return ""


def process_range(year: int, start_num: int, end_num: int):
    """Process multiple JORADP documents"""
    raw_dir = Path(f"data/raw_joradp/{year}")
    raw_dir.mkdir(parents=True, exist_ok=True)

    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; 64x)"}
    results = []

    for num in range(start_num, end_num + 1):
        url = generate_url(year, num)
        pdf_path = raw_dir / f"A{year}{num:03}.pdf"

        print(f"\n[{num}/{end_num}] Processing...")
        success = False

        if pdf_path.exists():
            print(f"Already exists: {pdf_path.name}")
            success = True
        else:
            success = download_pdf(url, pdf_path, headers)
        if not success:
            continue

        text = extract_text(pdf_path)

        results.append(
            {
                "year": year,
                "number": num,
                "url": url,
                "filename": pdf_path.name,
                "text_length": len(text),
                "status": "success",
            }
        )

        time.sleep(2)  # 2 is safer (maybe change to 1)

    with open(f"data/joradp_{year}_{start_num:03d}_{end_num:03d}.json", "w") as f:
        json.dump(results, f, indent=2)

    print(f"\nCompleted: {len(results)} documents processed")


def main():
    process_range(2026, 10, 18)


if __name__ == "__main__":
    main()
