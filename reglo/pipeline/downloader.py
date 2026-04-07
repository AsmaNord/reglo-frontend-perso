import time
from pathlib import Path

import certifi
import httpx

from reglo.pipeline.models import DownloadResult


DEFAULT_VERIFY = certifi.where()


class ExistenceCheckError(Exception):
    """Raised when a URL existence check cannot be reliably determined"""


def url_exists(
    url: str,
    headers: dict | None = None,
    timeout: int = 15,
    retries: int = 3,
    backoff: float = 2.0,
) -> bool | None:
    """Check if a URL exists"""

    for attempt in range(1, retries + 1):
        try:
            print(f"[url_exists] Attempt {attempt}/{retries}: {url}")
            response = httpx.get(
                url,
                headers=headers,
                timeout=timeout,
                follow_redirects=True,
                verify=False,  # Désactivation de la vérification SSL si besoin
            )

            print(f"[url_exists] Status (response.status_code) for {url}")

            if response.status_code == 200:
                return True

            if response.status_code == 404:
                return False

            raise ExistenceCheckError(
                f"Unexpected status {response.status_code} for {url}"
            )

        except httpx.TimeoutException as e:
            error = f"Timeout: {type(e).__name__}: {e}"
            print(f"[url_exists] {error}")

        except httpx.RequestError as e:
            error = f"Request error: {type(e).__name__}: {e}"
            print(f"[url_exists] {error}")

        if attempt < retries:
            time.sleep(backoff * attempt)
        else:
            raise ExistenceCheckError(
                f"Could not verify existence {url} after {retries} attempts ({error})"
            )


def download_pdf(
    url: str,
    save_path: Path,
    headers: dict,
    timeout: int = 30,
    retries: int = 3,
    backoff: float = 2.0,
) -> DownloadResult:
    """Download PDF, return True if success"""

    for attempt in range(1, retries + 1):
        try:
            response = httpx.get(
                url,
                headers=headers,
                timeout=30,
                follow_redirects=True,
                verify=DEFAULT_VERIFY,
            )

            if response.status_code == 404:
                return DownloadResult(
                    success=False,
                    url=url,
                    status_code=404,
                    error="Issue does not exist",
                )

            if response.status_code != 200:
                return DownloadResult(
                    success=False,
                    url=url,
                    status_code=response.status_code,
                    error=f"Server error {response.status_code}",
                )

            save_path.parent.mkdir(parents=True, exist_ok=True)
            save_path.write_bytes(response.content)

            return DownloadResult(
                success=True,
                url=url,
                path=save_path,
                status_code=200,
            )

        except httpx.TimeoutException as e:
            last_error = (
                f"Timeout on attempt {attempt}/{retries}: {type(e).__name__}: {e}"
            )
            print(f"[download_pdf] {last_error}")

        except httpx.RequestError as e:
            last_error = (
                f"Request error on attempt {attempt}/{retries}: {type(e).__name__}: {e}"
            )
            print(f"[download_pdf] {last_error}")

        if attempt < retries:
            time.sleep(backoff * attempt)

    return DownloadResult(
        success=False,
        url=url,
        error=last_error,
    )
