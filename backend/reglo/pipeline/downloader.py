from dataclasses import dataclass
import logging
import os
from pathlib import Path
import ssl
import time

import certifi
import httpx

from reglo.pipeline.models import DownloadResult


DEFAULT_VERIFY = certifi.where()
LOGGER = logging.getLogger(__name__)
_SSL_DISABLED_LOGGED = False


class ExistenceCheckError(Exception):
    """Raised when a URL existence check cannot be reliably determined"""

    def __init__(self, message: str, status: str = "unknown", status_code: int | None = None):
        super().__init__(message)
        self.status = status
        self.status_code = status_code


@dataclass(frozen=True)
class ExistenceResult:
    exists: bool | None
    status: str
    status_code: int | None = None
    error: str | None = None


def _ssl_verify_setting() -> str | bool:
    global _SSL_DISABLED_LOGGED

    verify_ssl = os.getenv("JORADP_VERIFY_SSL", "true").strip().lower()
    if verify_ssl in {"0", "false", "no", "off"}:
        if not _SSL_DISABLED_LOGGED:
            LOGGER.warning("JORADP SSL verification disabled for local development")
            _SSL_DISABLED_LOGGED = True
        return False

    ca_bundle = os.getenv("JORADP_CA_BUNDLE")
    if ca_bundle:
        return ca_bundle

    return DEFAULT_VERIFY


def _classify_request_error(error: httpx.RequestError) -> str:
    if isinstance(error, httpx.TimeoutException):
        return "timeout"

    cause = getattr(error, "__cause__", None)
    if isinstance(cause, ssl.SSLError) or "SSL" in str(error).upper():
        return "ssl_error"

    return "network_error"


def _status_from_response(status_code: int) -> str:
    if status_code == 200:
        return "exists"
    if status_code == 404:
        return "missing"
    if 500 <= status_code <= 599:
        return "server_error"
    return "unknown"


def check_url_exists(
    url: str,
    headers: dict | None = None,
    timeout: int = 15,
    retries: int = 3,
    backoff: float = 2.0,
) -> ExistenceResult:
    """Check URL existence without treating transient failures as missing."""

    last_status = "unknown"
    last_error = None
    last_status_code = None

    for attempt in range(1, retries + 1):
        try:
            LOGGER.info("[url_exists] Attempt %s/%s: %s", attempt, retries, url)
            response = httpx.get(
                url,
                headers=headers,
                timeout=timeout,
                follow_redirects=True,
                verify=_ssl_verify_setting(),
            )

            status = _status_from_response(response.status_code)
            if status == "exists":
                return ExistenceResult(
                    exists=True,
                    status=status,
                    status_code=response.status_code,
                )
            if status == "missing":
                return ExistenceResult(
                    exists=False,
                    status=status,
                    status_code=response.status_code,
                    error="Issue does not exist",
                )

            last_status = status
            last_status_code = response.status_code
            last_error = f"Unexpected status {response.status_code} for {url}"

        except httpx.RequestError as e:
            last_status = _classify_request_error(e)
            last_error = f"{type(e).__name__}: {e}"
            LOGGER.warning("[url_exists] %s: %s", last_status, last_error)

        if attempt < retries:
            time.sleep(backoff * attempt)

    return ExistenceResult(
        exists=None,
        status=last_status,
        status_code=last_status_code,
        error=last_error or f"Could not verify existence {url}",
    )


def url_exists(
    url: str,
    headers: dict | None = None,
    timeout: int = 15,
    retries: int = 3,
    backoff: float = 2.0,
) -> bool | None:
    """Backward-compatible boolean existence check."""
    result = check_url_exists(
        url=url,
        headers=headers,
        timeout=timeout,
        retries=retries,
        backoff=backoff,
    )
    if result.exists is None:
        raise ExistenceCheckError(
            result.error or "Could not verify existence",
            status=result.status,
            status_code=result.status_code,
        )
    return result.exists


def download_pdf(
    url: str,
    save_path: Path,
    headers: dict,
    timeout: int = 30,
    retries: int = 3,
    backoff: float = 2.0,
) -> DownloadResult:
    """Download PDF without treating transient failures as missing."""

    last_error = None
    last_status = "unknown"
    last_status_code = None
    for attempt in range(1, retries + 1):
        try:
            response = httpx.get(
                url,
                headers=headers,
                timeout=timeout,
                follow_redirects=True,
                verify=_ssl_verify_setting(),
            )

            if response.status_code == 404:
                return DownloadResult(
                    success=False,
                    url=url,
                    status_code=404,
                    error="Issue does not exist",
                    status="missing",
                )

            if response.status_code != 200:
                last_status = _status_from_response(response.status_code)
                last_status_code = response.status_code
                last_error = f"HTTP status {response.status_code}"
                if last_status != "server_error":
                    last_status = "unknown"
                if attempt < retries:
                    time.sleep(backoff * attempt)
                    continue
                break

            save_path.parent.mkdir(parents=True, exist_ok=True)
            save_path.write_bytes(response.content)

            return DownloadResult(
                success=True,
                url=url,
                path=save_path,
                status_code=200,
                status="downloaded",
            )

        except httpx.RequestError as e:
            last_status = _classify_request_error(e)
            last_error = f"{type(e).__name__}: {e}"
            LOGGER.warning(
                "[download_pdf] %s on attempt %s/%s: %s",
                last_status,
                attempt,
                retries,
                last_error,
            )

        if attempt < retries:
            time.sleep(backoff * attempt)

    return DownloadResult(
        success=False,
        url=url,
        status_code=last_status_code,
        error=last_error,
        status=last_status,
    )
