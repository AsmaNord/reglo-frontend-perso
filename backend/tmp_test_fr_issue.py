from pathlib import Path
from reglo.sources.joradp.fr_issue import (
    split_issue_into_pages,
    classify_page,
    extract_body_pages,
)

path = Path(
    "/home/notkossai/Projects/pfe/REGLO/backend/data/joradp/txt/fr/2020/F2020020.txt"
)
text = path.read_text(encoding="utf-8")

pages = split_issue_into_pages(text)
print("TOTAL PAGES:", len(pages))

for page_number, page_text in pages:
    page_type = classify_page(page_text)
    preview = " ".join(page_text.splitlines()[:5])
    print(f"\nPAGE {page_number} | TYPE={page_type}")
    print(preview[:300])

body_pages = extract_body_pages(text)
print("\nBODY PAGE NUMBERS:", [page_number for page_number, _ in body_pages])
print("BODY PAGE COUNT:", len(body_pages))
