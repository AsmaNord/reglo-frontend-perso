from pathlib import Path
from reglo.sources.joradp.parser import parse_issue
from reglo.sources.joradp.schema import Issue

# ==========================================
# CONFIGURATION
# ==========================================
# Put the exact path to your text file here
TEXT_FILE_PATH = Path(
    "/home/notkossai/Projects/pfe/REGLO/data/joradp/txt/ar/2016/A2016005.txt"
)


def run_parser_test():
    print("=" * 60)
    print(" REGLO PARSER TEST ")
    print("=" * 60)

    if not TEXT_FILE_PATH.exists():
        print(f"\nERROR: File not found at {TEXT_FILE_PATH}")
        return

    # 1. Read the text file
    print(f"\n[INPUT] Reading from: {TEXT_FILE_PATH.name}")
    raw_text = TEXT_FILE_PATH.read_text(encoding="utf-8")

    # 2. Clean the ENTIRE text block before the parser sees it
    import re

    _BIDI_CHARS = (
        f"[{chr(0x200E)}{chr(0x200F)}{chr(0x202A)}-{chr(0x202E)}{chr(0xFEFF)}]"
    )
    _BIDI_REGEX = re.compile(_BIDI_CHARS)

    # Also remove those spurious 'r' and 'Y' artifacts!
    _ARTIFACT_RE = re.compile(
        rf"([{chr(0x0600)}-{chr(0x06FF)}])\s+[rYH]\s+([{chr(0x0600)}-{chr(0x06FF)}])"
    )

    raw_text = _BIDI_REGEX.sub("", raw_text)
    raw_text = _ARTIFACT_RE.sub(r"\1\2", raw_text)

    # 3. Split into pages
    pages = [page.strip() for page in raw_text.split("\f") if page.strip()]
    print(f"[INPUT] Found {len(pages)} pages.")

    # 3. Run the parser
    issue: Issue = parse_issue(pdf_path=str(TEXT_FILE_PATH), pages_text=pages)

    # 4. Print Cover Results
    print("\n--- COVER METADATA ---")
    print(f"Issue Number : {issue.issue_number}")
    print(f"Year Label   : {issue.issue_year_label}")
    print(f"Hijri Date   : {issue.publication_date_hijri}")
    print(f"Greg. Date   : {issue.publication_date_gregorian}")

    # 5. Print TOC Results
    print(f"\n--- TABLE OF CONTENTS ({len(issue.toc_entries)} found) ---")
    for i, entry in enumerate(issue.toc_entries[:5], start=1):
        print(
            f"{i}. [{entry.section_norm.value}] {entry.title_raw[:60]}... (p.{entry.page_start_toc})"
        )
    if len(issue.toc_entries) > 5:
        print(f"... and {len(issue.toc_entries) - 5} more entries.")

    # 6. Print Acts (Laws) Results
    print(f"\n--- ACTS / LAWS ({len(issue.acts)} found) ---")
    for i, act in enumerate(issue.acts[:3], start=1):
        print(f"{i}. Type: {act.act_type_raw}")
        print(f"   Title: {act.title_raw[:70]}...")
        print(f"   Dates: {act.act_date_hijri} / {act.act_date_gregorian}")
        print(f"   Number: {act.act_number_norm}")
        print(f"   Articles found: {len(act.articles)}")
        print(f"   Confidence Score: {act.confidence}")
        print("-" * 40)
    if len(issue.acts) > 3:
        print(f"... and {len(issue.acts) - 3} more acts.")


if __name__ == "__main__":
    run_parser_test()
