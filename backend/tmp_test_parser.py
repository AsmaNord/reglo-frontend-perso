from pathlib import Path
from reglo.sources.joradp.fr_pipeline import build_records_from_issue_text

text = Path(
    "/home/notkossai/Projects/pfe/REGLO/backend/data/joradp/txt/fr/2020/F2020020.txt"
).read_text(encoding="utf-8")

records = build_records_from_issue_text(text=text, issue_year=2020)

print("records:", len(records))

for i, record in enumerate(records[:20], start=1):
    journal_number = record.journal_reference.journal_number
    publication_date = record.journal_reference.publication_date
    nature = record.nature
    text_reference = record.text_reference
    institution = record.institution_or_ministry
    sector = record.sector

    print(f"\n--- record {i} ---")
    print("title:", repr(record.title))
    print(
        "journal_number:",
        repr(journal_number),
        "len=",
        len(journal_number) if journal_number else 0,
    )
    print(
        "publication_date:",
        repr(publication_date),
        "len=",
        len(publication_date) if publication_date else 0,
    )
    print("nature:", repr(nature), "len=", len(nature) if nature else 0)
    print(
        "text_reference:",
        repr(text_reference),
        "len=",
        len(text_reference) if text_reference else 0,
    )
    print(
        "institution:",
        repr(institution),
        "len=",
        len(institution) if institution else 0,
    )
    print("sector:", repr(sector), "len=", len(sector) if sector else 0)
