from __future__ import annotations

import argparse
from pathlib import Path

from reglo.sources.joradp.fr_pipeline import (
    build_records_from_issue_text,
    inspect_issue_structure,
)


def main() -> None:
    parser = argparse.ArgumentParser(description="Inspect one French JORADP issue.")
    parser.add_argument("issue_path", help="Path to extracted .txt issue file")
    parser.add_argument("--year", type=int, default=None, help="Issue year override")
    parser.add_argument("--pages", action="store_true", help="Print page zoning")
    parser.add_argument("--events", action="store_true", help="Print structural events")
    parser.add_argument("--records", action="store_true", help="Print final structured records")
    args = parser.parse_args()

    issue_path = Path(args.issue_path)
    text = issue_path.read_text(encoding="utf-8")
    structured_issue = inspect_issue_structure(text)
    issue_year = args.year or _infer_issue_year(issue_path)
    records = build_records_from_issue_text(text, issue_year=issue_year)

    if not any([args.pages, args.events, args.records]):
        args.pages = True
        args.events = True
        args.records = True

    if args.pages:
        print("== Pages ==")
        for page in structured_issue.pages:
            print(
                f"page_index={page.index} page_number={page.page_number} zone={page.zone} lines={len(page.content_lines)}"
            )
        print()

    if args.events:
        print("== Events ==")
        for event in structured_issue.events:
            print(
                f"{event.event_type:16} page={event.page_number!s:>3} line={event.line_number:>3} value={event.value!r} text={event.text[:160]!r}"
            )
        print()

    if args.records:
        print("== Records ==")
        for index, record in enumerate(records, start=1):
            print(f"[{index}] {record.title}")
            print(
                f"  nature={record.nature!r} nature_key={record.nature_key!r} reference={record.text_reference!r} text_date={record.text_date!r}"
            )
            print(
                f"  authority={record.institution_or_ministry!r} authority_key={record.institution_key!r}"
            )
            print(f"  sector={record.sector!r} sector_key={record.sector_key!r}")
            print(f"  pages={record.page_start!r}-{record.page_end!r}")
            print(f"  keywords={record.keywords}")
            print()


def _infer_issue_year(issue_path: Path) -> int:
    for part in reversed(issue_path.parts):
        if part.isdigit() and len(part) == 4:
            return int(part)
    raise ValueError("Unable to infer issue year from path. Use --year.")


if __name__ == "__main__":
    main()
