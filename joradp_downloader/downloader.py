from pathlib import Path

import httpx


def download_pdf(url: str, save_path: Path, headers: dict) -> bool:
    """Download PDF, return True if success"""
    try:
        response = httpx.get(url, headers=headers, timeout=30)

        if response.status_code == 404:
            print("Issue does not exist")
            return False

        if response.status_code != 200:
            print(f"Server error {response.status_code}: {url}")
            return False

        save_path.parent.mkdir(parents=True, exist_ok=True)
        save_path.write_bytes(response.content)

        print(f"Saved: {save_path.name} ({len(response.content)} bytes)")
        return True

    except httpx.TimeoutException:
        print(f"Connection timeout: {url}")
        return False

    except httpx.RequestError:
        print(f"Connection error: {url}")
        return False
