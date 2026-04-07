import argparse
import time
import requests
from pathlib import Path
from .sources.joradp.service import fetch_issue, find_latest_issue
from .pipeline.storage import send_to_api


def get_auth_token():
    """Get JWT token from Django API."""
    try:
        # Remplace par tes vrais identifiants
        login_data = {"username": "admin", "password": "reglosuperuser"}
        r = requests.post("http://127.0.0.1:8000/api/token/", json=login_data)
        return r.json().get("access")
    except Exception as e:
        print(f"Auth Error: {e}")
        return None


def format_result(issue_number: int, result: dict) -> str:
    status = "DOWNLOADED" if result.get("downloaded") else "SKIPPED"
    if result.get("download_error"):
        status = "ERROR"
    parts = [
        f"Issue {issue_number:03d}",
        f"Status: {status}",
        f"Chars: {result.get('text_length', 0)}",
    ]
    return " | ".join(parts)


def main():
    parser = argparse.ArgumentParser(description="JORADP downloader CLI")
    subparsers = parser.add_subparsers(dest="command", required=True)

    # ... (les arguments restent les mêmes) ...
    issue_parser = subparsers.add_parser("issue", help="Download one issue")
    issue_parser.add_argument("--year", type=int, required=True)
    issue_parser.add_argument("--number", type=int, required=True)
    issue_parser.add_argument(
        "--version-id", type=int, help="The ID of the Document Version in Django"
    )
    issue_parser.add_argument("--language", choices=["ar", "fr"], default="ar")
    issue_parser.add_argument("--output-dir", default="data/joradp")
    issue_parser.add_argument("--force", action="store_true")
    issue_parser.add_argument("--ocr", choices=["ask", "auto", "none"], default="ask")

    # test d'intégration simplifié
    args = parser.parse_args()

    if args.command == "issue":
        result = fetch_issue(
            year=args.year,
            number=args.number,
            language=args.language,
            base_dir=Path(args.output_dir),
            skip_existing=not args.force,
            ocr_mode=args.ocr,
        )
        print(format_result(args.number, result))

        # --- LE PONT VERS L'API (Version Corrigée avec alert_type) ---
        extracted_content = None

        if result.get("text"):
            extracted_content = result.get("text")
        elif result.get("text_path"):
            path = Path(result.get("text_path"))
            if path.exists():
                extracted_content = path.read_text(encoding="utf-8")

        if args.version_id and extracted_content:
            print(f"Texte récupéré depuis le fichier ({len(extracted_content)} chars).")
            print(f"Connecting to API to update Version {args.version_id}...")
            token = get_auth_token()
            if token:
                payload = {
                    "document": 3,  # À REGLER APRÉS LE TEST!!!!!!!! ID du document "Test Scraper JORADP"
                    "version_hash": f"manual-import-15-{int(time.time())}",  # Pour éviter les doublons
                    "extracted_text": extracted_content,
                    "extraction_method": (
                        "scraper_ocr" if result.get("ocr_used") else "scraper_direct"
                    ),
                    # Pour regler le probleme de "alert_type" is required
                    "alert_type": "initial_import",
                    # --- AJOUT DES CHAMPS MANQUANTS---
                    ##"version_hash": result.get("version_hash", "manual-import-15"),
                    "language": args.language or "ar",
                    # --------------------------------------
                }
                send_to_api(token, payload)
            else:
                print("Erreur : Token non récupéré. Vérifie ton CORE > Users.")
        else:
            print("Impossible de trouver le texte (ni en mémoire, ni sur le disque).")
        # ---------------------------


if __name__ == "__main__":
    main()
