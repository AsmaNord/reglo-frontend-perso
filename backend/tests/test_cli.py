from __future__ import annotations

import sys
import unittest
from io import StringIO
from pathlib import Path
from unittest.mock import patch

from reglo import cli
from reglo.sources.joradp import service


class JoradpCliTests(unittest.TestCase):
    def test_issue_command_uses_active_joradp_service_import(self):
        self.assertIs(cli.fetch_issue, service.fetch_issue)
        self.assertEqual(cli.fetch_issue.__module__, "reglo.sources.joradp.service")

    def test_issue_command_runs_with_active_service_patch(self):
        result = {
            "year": 2020,
            "issue_number": 20,
            "downloaded": True,
            "already_exists": False,
            "url": "https://www.joradp.dz/FTP/jo-FRANCAIS/2020/F2020020.pdf",
            "path": "data/joradp/raw/fr/2020/F2020020.pdf",
            "text_path": "data/joradp/txt/fr/2020/F2020020.txt",
            "text": "",
            "text_length": 0,
            "requires_ocr": False,
            "ocr_used": False,
            "extraction_success": True,
            "extraction_error": None,
            "download_error": None,
            "status_code": 200,
            "parsed_records": [],
            "parsed_record_count": 0,
            "parse_error": None,
        }

        argv = [
            "python -m reglo.cli",
            "issue",
            "--year",
            "2020",
            "--number",
            "20",
            "--language",
            "fr",
            "--output-dir",
            "data/joradp",
            "--ocr",
            "none",
        ]

        with (
            patch.object(sys, "argv", argv),
            patch("reglo.cli.fetch_issue", return_value=result) as fetch_issue,
            patch("reglo.cli.process_api_upload") as process_api_upload,
            patch("sys.stdout", new_callable=StringIO) as stdout,
        ):
            cli.main()

        fetch_issue.assert_called_once_with(
            year=2020,
            number=20,
            language="fr",
            base_dir=Path("data/joradp"),
            skip_existing=True,
            ocr_mode="none",
        )
        process_api_upload.assert_called_once_with(result, "fr")
        self.assertIn("Issue 020 | Status: DOWNLOADED", stdout.getvalue())


if __name__ == "__main__":
    unittest.main()
