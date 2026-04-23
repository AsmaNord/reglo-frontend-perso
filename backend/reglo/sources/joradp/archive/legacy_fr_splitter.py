import re
from typing import List


def split_into_legal_blocks(text: str) -> List[str]:
    """Legacy regex splitter kept for archive purposes only."""

    pattern = r"(?=\n(?:Décret|Arrêté|Décision|Loi|Avis|Proclamation)\b)"
    blocks = re.split(pattern, text)

    cleaned_blocks = []
    for block in blocks:
        block = block.strip()

        if not block:
            continue

        if len(block) < 100:
            continue

        if "JOURNAL OFFICIEL" in block[:200]:
            continue

        if "SOMMAIRE" in block[:200]:
            continue

        if re.search(r"(Décret|Arrêté|Décision|Loi)", block):
            cleaned_blocks.append(block)

    return cleaned_blocks
