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
