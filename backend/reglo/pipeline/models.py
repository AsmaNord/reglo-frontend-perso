from dataclasses import dataclass
from pathlib import Path
from typing import Optional


@dataclass
class DownloadResult:
    success: bool
    url: str
    path: Optional[Path] = None
    status_code: Optional[int] = None
    error: Optional[str] = None
    status: str = "unknown"


@dataclass
class ExtractionResult:
    success: bool
    text: str
    text_length: int
    requires_ocr: bool = False
    error: Optional[str] = None
