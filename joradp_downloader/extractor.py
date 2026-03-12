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
    total_text = 0
    total_images = 0

    with fitz.open(pdf_path) as doc:
        for page in doc:
            total_text += len(str(page.get_text("text")).strip())
            if page.get_images():
                total_images += 1

        page_count = len(doc)

        return total_text < 100 * page_count and total_images > page_count * 0.6
