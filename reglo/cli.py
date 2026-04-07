import argparse
import time
from pathlib import Path
from .sources.joradp.service import fetch_issue, find_latest_issue

# On importe tes fonctions PROPRES depuis storage.py (celles avec .env)
from .pipeline.storage import get_auth_token, send_to_api


def format_result(issue_number: int, result: dict) -> str:
    status = "DOWNLOADED" if result.get("downloaded") else "SKIPPED"
    if result.get("download_error"):
        status = "ERROR"
    ocr_needed = "YES" if result.get("requires_ocr") else "NO"
    ocr_used = "YES" if result.get("ocr_used") else "NO"
    chars = result.get("text_length", 0)
    parts = [
        f"Issue {issue_number:03d}",
        f"Status: {status}",
        f"OCR Needed: {ocr_needed}",
        f"OCR Used: {ocr_used}",
        f"Chars: {chars}",
    ]
    if result.get("already_exists"):
        parts.append("Reason: already exists")
    if result.get("download_error"):
        parts.append(f"Download Error: {result['download_error']}")
    if result.get("extraction_error"):
        parts.append(f"Extraction Error: {result['extraction_error']}")
    return " | ".join(parts)


def process_api_upload(result, language):
    """
    Logique d'intégration : Lecture du fichier et envoi dynamique vers Django.
    """
    # Si le fichier existe déjà et qu'on n'a pas forcé le traitement, on évite les doublons en base
    if result.get("already_exists") and not result.get("ocr_used"):
        print("ℹ️ Local file exists. Skipping API upload (Use --force to override).")
        return

    extracted_content = None

    # Récupération du texte (soit en mémoire, soit sur disque)
    if result.get("text"):
        extracted_content = result.get("text")
    elif result.get("text_path"):
        path = Path(result.get("text_path"))
        if path.exists():
            try:
                extracted_content = path.read_text(encoding="utf-8")
            except Exception as e:
                print(f"Error reading text file: {e}")

    # Envoi vers l'API si on a du contenu
    if extracted_content:
        token = get_auth_token()
        if token:
            print(
                f"Uploading Issue {result.get('issue_number')} ({result.get('year')}) to API..."
            )
            payload = {
                "year": result.get("year"),
                "issue_number": result.get("issue_number"),
                "source_name": "joradp",
                "version_hash": f"auto-{language}-{int(time.time())}",
                "extracted_text": extracted_content,
                "extraction_method": (
                    "scraper_ocr" if result.get("ocr_used") else "scraper_direct"
                ),
                "alert_type": "initial_import",
                "language": language,
            }
            send_to_api(token, payload)
        else:
            print(
                "Auth Error: Check your .env credentials and ensure Django is running."
            )
    else:
        print("No text content found to upload.")


def main():
    parser = argparse.ArgumentParser(description="JORADP downloader CLI")
    subparsers = parser.add_subparsers(dest="command", required=True)

    # Commande pour un seul numéro
    issue_parser = subparsers.add_parser("issue", help="Download one issue")
    issue_parser.add_argument("--year", type=int, required=True)
    issue_parser.add_argument("--number", type=int, required=True)
    issue_parser.add_argument("--language", choices=["ar", "fr"], default="ar")
    issue_parser.add_argument("--output-dir", default="data/joradp")
    issue_parser.add_argument("--force", action="store_true")
    issue_parser.add_argument("--ocr", choices=["ask", "auto", "none"], default="ask")

    # Commande pour une plage de numéros
    range_parser = subparsers.add_parser("range", help="Download a range of issues")
    range_parser.add_argument("--year", type=int, required=True)
    range_parser.add_argument("--start", type=int, required=True)
    range_parser.add_argument("--end", type=int, required=True)
    range_parser.add_argument("--language", choices=["ar", "fr"], default="ar")
    range_parser.add_argument("--output-dir", default="data/joradp")
    range_parser.add_argument("--force", action="store_true")
    range_parser.add_argument("--ocr", choices=["ask", "auto", "none"], default="ask")

    # Commande pour trouver le dernier numéro
    latest_parser = subparsers.add_parser("latest", help="Find latest issue for a year")
    latest_parser.add_argument("--year", type=int, required=True)
    latest_parser.add_argument("--language", choices=["ar", "fr"], default="ar")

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
        # --- AJOUT PROFESSIONNEL : On sature le dictionnaire avec les métadonnées de contexte
        # Si fetch_issue ne les a pas mis, on les ajoute pour que l'API les reçoive
        result["year"] = result.get("year") or args.year
        result["issue_number"] = result.get("issue_number") or args.number

        print(format_result(args.number, result))
        process_api_upload(result, args.language)
        print("-" * 40)

    elif args.command == "range":
        for number in range(args.start, args.end + 1):
            result = fetch_issue(
                year=args.year,
                number=number,
                language=args.language,
                base_dir=Path(args.output_dir),
                skip_existing=not args.force,
                ocr_mode=args.ocr,
            )
            print(format_result(number, result))
            process_api_upload(result, args.language)
            print("-" * 40)
            time.sleep(1.0)

    elif args.command == "latest":
        latest = find_latest_issue(year=args.year, language=args.language)
        if latest is None:
            print("No issue found")
        else:
            print(f"Latest issue for {args.year} ({args.language}) is: {latest}")


if __name__ == "__main__":
    main()
