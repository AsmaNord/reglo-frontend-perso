from pathlib import Path
from unittest import TestCase
from unittest.mock import patch

import httpx

from reglo.pipeline.downloader import check_url_exists, download_pdf


class DownloaderStatusTests(TestCase):
    def test_ssl_error_is_unknown_not_missing(self):
        with patch(
            "reglo.pipeline.downloader.httpx.get",
            side_effect=httpx.ConnectError("SSL certificate verify failed"),
        ):
            result = check_url_exists("https://www.joradp.dz/example.pdf", retries=1)

        self.assertIsNone(result.exists)
        self.assertEqual(result.status, "ssl_error")

    def test_network_error_download_is_not_missing(self):
        with patch(
            "reglo.pipeline.downloader.httpx.get",
            side_effect=httpx.ConnectError("connection refused"),
        ):
            result = download_pdf(
                "https://www.joradp.dz/example.pdf",
                Path("/tmp/reglo-test.pdf"),
                headers={},
                retries=1,
            )

        self.assertFalse(result.success)
        self.assertEqual(result.status, "network_error")
        self.assertNotEqual(result.status, "missing")

    def test_404_is_missing(self):
        response = httpx.Response(404, request=httpx.Request("GET", "https://x.test"))
        with patch("reglo.pipeline.downloader.httpx.get", return_value=response):
            result = check_url_exists("https://www.joradp.dz/missing.pdf", retries=1)

        self.assertFalse(result.exists)
        self.assertEqual(result.status, "missing")
        self.assertEqual(result.status_code, 404)
