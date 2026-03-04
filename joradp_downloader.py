import json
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


def main():
    year = 2026
    number = 1

    url = generate_url(year, number)
    pdf_path = Path(f"data/raw_joradp/{year}/A{year}{number:03d}.pdf")
    headers = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)"}

    print(f"Step 1: Download {url}")
    success = download_pdf(url, pdf_path, headers)

    if success:
        print("\nStep 2: Extract text")
        text = extract_text(pdf_path)

        result = {
            "year": year,
            "number": number,
            "url": url,
            "pdf_path": str(pdf_path),
            "text_length": len(text),
            "text_perview": text[:500],
        }

        json_path = Path(f"data/joradp_{year}_{number:03d}.json")
        json_path.parent.mkdir(parents=True, exist_ok=True)

        with open(json_path, "w", encoding="utf-8") as f:
            json.dump(result, f, indent=2, ensure_ascii=False)

        print(f"\nStep 3: Saved metadata to {json_path}")
        print(f"\nText preview:\n{text[:200]}...")

    else:
        print("Download failed, skippig extraction")


if __name__ == "__main__":
    main()
