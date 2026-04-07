import requests
from pathlib import Path

LANGUAGE_PREFIX = {
    "ar": "A",
    "fr": "F",
}


def build_raw_path(year: int, number: int, language: str, base_dir: Path) -> Path:
    prefix = LANGUAGE_PREFIX[language]
    filename = f"{prefix}{year}{number:03d}.pdf"
    return base_dir / "raw" / language / str(year) / filename


def build_text_path(year: int, number: int, language: str, base_dir: Path) -> Path:
    prefix = LANGUAGE_PREFIX[language]
    filename = f"{prefix}{year}{number:03d}.txt"
    return base_dir / "txt" / language / str(year) / filename


def save_text(text: str, text_path: Path) -> None:
    """Save the scraped text to a local file for backup."""
    text_path.parent.mkdir(parents=True, exist_ok=True)
    text_path.write_text(text, encoding="utf-8")


def send_to_api(token: str, data: dict):
    """
    Send the scraped data to the Django API.
    """
    url = "http://127.0.0.1:8000/api/regulatory/document-versions/"
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}

    response = requests.post(url, json=data, headers=headers)

    if response.status_code == 201:
        print("Successfully sent to Database!")
    else:
        print(f"Failed to send. Error {response.status_code}: {response.text}")
