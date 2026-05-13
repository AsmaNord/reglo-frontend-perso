from django.core.management.base import BaseCommand

from apps.regulatory.scraper_service import run_manual_import, suggest_ocr_mode


class Command(BaseCommand):
    help = "Run one manual JORADP import using the same service as the admin button."

    def add_arguments(self, parser):
        parser.add_argument("--year", type=int, required=True)
        parser.add_argument("--language", choices=["fr", "ar"], default="fr")
        parser.add_argument("--issue-number", type=int, default=None)
        parser.add_argument("--ocr-mode", choices=["auto", "off", "none", "ask"], default=None)

    def handle(self, *args, **options):
        year = options["year"]
        ocr_mode = options["ocr_mode"] or suggest_ocr_mode(year)
        result = run_manual_import(
            year=year,
            language=options["language"],
            issue_number=options["issue_number"],
            ocr_mode=ocr_mode,
        )

        issue = result.get("issue_code") or "latest"
        self.stdout.write(
            f"{issue} | status={result['status']} | result={result['result']} | "
            f"parsed={result['parsed_record_count']}"
        )
        if result.get("error_message"):
            self.stdout.write(self.style.WARNING(result["error_message"]))
