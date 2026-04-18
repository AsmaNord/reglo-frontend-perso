from pathlib import Path

from reglo.sources.joradp.fr_pipeline import build_records_from_issue_text

text = Path(
    "/home/notkossai/Projects/pfe/REGLO/backend/data/joradp/txt/fr/2020/F2020020.txt"
).read_text(encoding="utf-8")

records = build_records_from_issue_text(text=text, issue_year=2020)

print("TOTAL RECORDS:", len(records))

for i, record in enumerate(records[:15], start=1):
    print(f"\n--- record {i} ---")
    print("title:", repr(record.title))
    print("nature:", repr(record.nature))
    print("text_reference:", repr(record.text_reference))
    print("institution:", repr(record.institution_or_ministry))
    print("sector:", repr(record.sector))
    print("page_start:", repr(record.page_start))
