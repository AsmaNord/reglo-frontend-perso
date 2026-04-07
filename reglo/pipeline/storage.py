import requests
import time
from pathlib import Path
import os
from dotenv import load_dotenv

load_dotenv()  # Charge les variables du fichier .env

LANGUAGE_PREFIX = {
    "ar": "A",
    "fr": "F",
}


def get_auth_token():
    """Get JWT token from Django API."""
    username = os.getenv("DJANGO_API_USER")
    password = os.getenv("DJANGO_API_PASSWORD")

    if not username or not password:
        print("Error: API credentials not found in .env file")
        return None
    try:
        login_data = {"username": username, "password": password}
        r = requests.post("http://127.0.0.1:8000/api/token/", json=login_data)
        r.raise_for_status()
        return r.json().get("access")
    except Exception as e:
        print(f"Auth Error: {e}")
        return None


def send_to_api(token: str, payload: dict):
    """
    Send the scraped data to the Django API with Bearer Token.
    """
    url = "http://127.0.0.1:8000/api/regulatory/document-versions/"
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    try:
        r = requests.post(url, json=payload, headers=headers)
        if r.status_code in [200, 201]:
            print("Successfully sent to Database!")
        else:
            print(f"Failed to send. API Error {r.status_code}: {r.text}")
    except Exception as e:
        print(f"Connection Error: {e}")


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
