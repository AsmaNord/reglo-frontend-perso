import fitz

from reglo.pipeline.models import ExtractionResult


def extract_text(pdf_path) -> ExtractionResult:
    """Extract text from PDF using PyMuPDF"""

    try:
        text_parts = []

        with fitz.open(pdf_path) as doc:
            for page in doc:
                text_parts.append(page.get_text() or "")

        text = "".join(text_parts)

        return ExtractionResult(
            success=True,
            text=text,
            text_length=len(text),
            requires_ocr=False,
        )

    except Exception as e:
        return ExtractionResult(
            success=False,
            text="",
            text_length=len(text),
            requires_ocr=False,
            error=str(e),
        )


def requires_ocr(pdf_path) -> bool:
    """Detect if PDF is lakely scanned (needs OCR)"""

    with fitz.open(pdf_path) as doc:
        total_text = 0
        total_images = 0

        for page in doc[:2]:
            text = str(page.get_text("text") or "")
            total_text += len(text.strip())

            images = page.get_images()
            total_images += len(images)

            if total_text > 200:
                return False

        return total_text < 100 and total_images > 0
