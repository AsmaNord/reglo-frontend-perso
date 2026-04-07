import requests
import time
from pathlib import Path

LANGUAGE_PREFIX = {
    "ar": "A",
    "fr": "F",
}


def get_auth_token():
    """Get JWT token from Django API (Ta fonction)."""
    try:
        login_data = {"username": "admin", "password": "reglosuperuser"}
        r = requests.post("http://127.0.0.1:8000/api/token/", json=login_data)
        return r.json().get("access")
    except Exception as e:
        print(f"Auth Error: {e}")
        return None


def send_to_api(token, payload):
    """Envoie les données vers Django (Ta fonction)."""
    url = "http://127.0.0.1:8000/api/regulatory/document-versions/"
    headers = {"Authorization": f"Bearer {token}"}
    try:
        r = requests.post(url, json=payload, headers=headers)
        if r.status_code in [200, 201]:
            print("Data successfully sent to Django!")
        else:
            print(f"API Error {r.status_code}: {r.text}")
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
    """Sauvegarde locale (Sa fonction)."""
    text_path.parent.mkdir(parents=True, exist_ok=True)
    text_path.write_text(text, encoding="utf-8")
