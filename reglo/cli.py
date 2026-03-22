import argparse
import time
from pathlib import Path

from .sources.joradp.service import fetch_issue, find_latest_issue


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


def main():
    parser = argparse.ArgumentParser(description="JORADP downloader CLI")
    subparsers = parser.add_subparsers(dest="command", required=True)

    issue_parser = subparsers.add_parser("issue", help="Download one issue")
    issue_parser.add_argument("--year", type=int, required=True)
    issue_parser.add_argument("--number", type=int, required=True)
    issue_parser.add_argument("--language", choices=["ar", "fr"], default="ar")
    issue_parser.add_argument("--output-dir", default="data/joradp")
    issue_parser.add_argument("--force", action="store_true")
    issue_parser.add_argument(
        "--ocr",
        choices=["ask", "auto", "none"],
        default="ask",
        help="OCR behavior: ask(default), auto, or none",
    )

    range_parser = subparsers.add_parser("range", help="Download a range of issues")
    range_parser.add_argument("--year", type=int, required=True)
    range_parser.add_argument("--start", type=int, required=True)
    range_parser.add_argument("--end", type=int, required=True)
    range_parser.add_argument("--language", choices=["ar", "fr"], default="ar")
    range_parser.add_argument("--output-dir", default="data/joradp")
    range_parser.add_argument("--force", action="store_true")
    range_parser.add_argument(
        "--ocr",
        choices=["ask", "auto", "none"],
        default="ask",
        help="OCR behavior: ask(default), auto, or none",
    )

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
            print("-" * 80)
            time.sleep(1.5)

    elif args.command == "latest":
        latest = find_latest_issue(
            year=args.year,
            language=args.language,
        )

        if latest is None:
            print("No issue found")
        else:
            print(f"latest issue for {args.year} ({args.language}) is: {latest}")


if __name__ == "__main__":
    main()
