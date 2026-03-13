import pytesseract
from pdf2image import convert_from_path


def ocr_pdf(pdf_path):
    images = convert_from_path(pdf_path)

    text_parts = []

    for img in images:
        text_parts.append(pytesseract.image_to_string(img))
    return "\n".join(text_parts)
