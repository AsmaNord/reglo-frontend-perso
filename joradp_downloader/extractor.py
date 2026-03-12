import fitz


def extract_text(pdf_path):
    """Extract text from PDF using PyMuPDF"""
    try:
        text_parts = []

        with fitz.open(pdf_path) as doc:
            for page in doc:
                text_parts.append(page.get_text() or "")  # better performance

        return "".join(text_parts)

    except Exception as e:
        print(f"Error extracting {pdf_path}: {e}")
        return ""


def requires_ocr(pdf_path) -> bool:
    with fitz.open(pdf_path) as doc:
        total_text = 0
        total_images = 0

        for page in doc[:2]:
            total_text += len(str(page.get_text("text")).strip())
            total_images += len(page.get_images())

        return total_text < 100 and total_images > 0
