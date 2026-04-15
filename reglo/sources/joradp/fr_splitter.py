import re
from typing import List


def split_into_legal_blocks(text: str) -> List[str]:
    """Split a full journal text into blocks.
    Each block should represent one legal text.

    Strategy:
    Split when we detect a new legal text start like:
    - Décret
    - Arrêté
    - Décision
    - Loi
    """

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
