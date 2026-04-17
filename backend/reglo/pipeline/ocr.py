import pytesseract
from pdf2image import convert_from_path

OCR_LANG_MAP = {
    "ar": "ara",
    "fr": "fra",
}


def ocr_pdf(pdf_path, language) -> str:
    tesseract_lang = OCR_LANG_MAP.get(language)
    images = convert_from_path(pdf_path)

    text_parts = []

    for img in images:
        text_parts.append(pytesseract.image_to_string(img, lang=tesseract_lang))
    return "\n".join(text_parts)
