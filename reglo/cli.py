import argparse
import time
from pathlib import Path

from .sources.joradp.service import fetch_issue, find_latest_issue

# Import de tes fonctions de connexion que nous avons mises dans storage.py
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
    Logique complète : Lecture du fichier local et envoi vers l'API Django.
    """
    # 1. Sécurité : Si le fichier existe déjà et qu'on n'a pas forcé (no OCR/no Download)
    # on peut décider d'arrêter là pour éviter les doublons en base de données.
    if result.get("already_exists") and not result.get("ocr_used"):
        print(
            "ℹ️ Le fichier existe déjà localement. Envoi API ignoré (Utilise --force pour renvoyer)."
        )
        return

    extracted_content = None

    # 2. Récupération du texte depuis le chemin fourni par le scraper
    if result.get("text_path"):
        path = Path(result.get("text_path"))
        if path.exists():
            try:
                extracted_content = path.read_text(encoding="utf-8")
                print(
                    f"Texte lu avec succès : {path.name} ({len(extracted_content)} chars)"
                )
            except Exception as e:
                print(f"Erreur lors de la lecture du fichier texte : {e}")

    # 3. Envoi vers l'API si on a du contenu
    if extracted_content:
        print(f"Connecting to API to update Database (Document ID: 3)...")
        token = get_auth_token()

        if token:
            payload = {
                # ON NE MET PLUS "document": 3
                # On envoie les "coordonnées" du document pour que Django le trouve tout seul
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
            # Cette fonction est déjà définie dans ton storage.py
            send_to_api(token, payload)
        else:
            print(
                "Erreur : Impossible de récupérer le Token. Vérifie que Django tourne."
            )
    else:
        print(
            "Aucun texte trouvé à envoyer (Vérifie l'extraction ou le chemin du fichier)."
        )


def main():
    parser = argparse.ArgumentParser(description="JORADP downloader CLI")
    subparsers = parser.add_subparsers(dest="command", required=True)

    issue_parser = subparsers.add_parser("issue", help="Download one issue")
    issue_parser.add_argument("--year", type=int, required=True)
    issue_parser.add_argument("--number", type=int, required=True)
    issue_parser.add_argument("--language", choices=["ar", "fr"], default="ar")
    issue_parser.add_argument("--output-dir", default="data/joradp")
    issue_parser.add_argument("--force", action="store_true")
    issue_parser.add_argument("--ocr", choices=["ask", "auto", "none"], default="ask")

    range_parser = subparsers.add_parser("range", help="Download a range of issues")
    range_parser.add_argument("--year", type=int, required=True)
    range_parser.add_argument("--start", type=int, required=True)
    range_parser.add_argument("--end", type=int, required=True)
    range_parser.add_argument("--language", choices=["ar", "fr"], default="ar")
    range_parser.add_argument("--output-dir", default="data/joradp")
    range_parser.add_argument("--force", action="store_true")
    range_parser.add_argument("--ocr", choices=["ask", "auto", "none"], default="ask")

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
        print(format_result(args.number, result))
        process_api_upload(result, args.language)  # Envoi API
        print("-" * 80)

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
            process_api_upload(
                result, args.language
            )  # Envoi API automatique pour chaque numéro
            print("-" * 80)
            time.sleep(1.5)

    elif args.command == "latest":
        latest = find_latest_issue(year=args.year, language=args.language)
        if latest is None:
            print("No issue found")
        else:
            print(f"latest issue for {args.year} ({args.language}) is: {latest}")


if __name__ == "__main__":
    main()
