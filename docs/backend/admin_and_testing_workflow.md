# Admin and Testing Workflow

## Current production model

- `CompanyDomain` is the active REGLO business-domain model.
- `Sector` is legacy support data and is now optional for company creation.
- `LegalTextRecord` stores normalized official metadata.
- `LegalTextDomainMatch` stores legal-text-to-company-domain relevance.
- `CompanyLegalTextMatch` stores legal-text-to-company relevance.
- `AdminActivityLog` stores recent admin/system events for the admin dashboard.
- `Notification` routes are derived from `notification_type` and `metadata`; `target_url` is no longer required.

## Admin workflow

### Company setup

In admin or API:

1. create or verify a company
2. assign one or more `CompanyDomain` values
3. assign collaborators to company domains if needed

When company domains change, company/legal-text matches are recomputed automatically.

### Legal text ingestion

Ingestion creates:

1. `DocumentVersion`
2. parsed `LegalTextRecord` rows
3. `LegalTextDomainMatch` rows
4. `CompanyLegalTextMatch` rows for companies whose selected company domains intersect

### Manual JORADP import

Admins use `POST /api/admin/scraper/run/` from the "Veille & Scraping" page.
The button opens an editable import form; it does not start a cron job or any
automatic scheduler.

Default form values:

- year: current year
- language: `fr`
- issue number: empty, so the backend safely discovers the latest issue
- OCR: `auto` for 1964-2002, `off` for 2003 and later

If an issue number is provided, the service first checks whether the
`DocumentVersion` already exists in the database. Existing versions are returned
as `already_exists` and no duplicate version is created. If the existing French
version has no `LegalTextRecord` rows, the same parser used by fresh imports is
run to backfill them. If no issue number is provided, the service discovers the
latest issue with a maximum upper bound of 200.

Import status is intentionally conservative:

- `success`: the journal was downloaded or already existed and at least 10 legal texts were parsed
- `partial`: the journal was available, but extraction/parser output was below 10 records or had a parser/extraction warning
- `failed`: the issue is confirmed missing or import failed
- `unknown`: SSL/network checks failed and the issue is not marked missing

`ScraperRun.metadata` stores only technical status fields such as discovered
latest issue, SSL verification, OCR mode, download flags, status code, parsed
record count, parser error, and error type. It does not store full journal text
or parsed legal-text payloads.

The admin scraper endpoint returns a `toast` payload for the admin UI with a
6-second timeout, status icon, French message, progress duration, and useful import
metadata.

Manual import history is available at `GET /api/admin/scraper/runs/` with
composable filters: `year`, `status`, `result`, `language`, `issue_number`, and
`mode`. Source status is available at `GET /api/admin/scraper/sources/`.

When a newly downloaded French journal parses successfully with at least 10
legal texts, manager and collaborator website notifications are created and
emails are sent in French. `NEW_JOURNAL` notifications include
`metadata.route_path`, `highlight_legal_text_ids`, and `highlight_match_ids` so
the frontend opens Veille Réglementaire and highlights relevant rows.

`JoradpIssueLatest` stores the latest known issue per year with `language="all"`.
French/Arabic affect the download path only; they do not create separate latest
issue numbers. Completed years visible in the admin reference image are seeded
as complete years, so they are reused without searching every time.

Only confirmed HTTP 404 is treated as `missing`. SSL, timeout, DNS/network,
connection, 5xx, and unknown responses remain `unknown`/error states and are
shown to admins as network/SSL failures, not missing issues.

For local development only, set:

```env
JORADP_VERIFY_SSL=false
```

The downloader logs `JORADP SSL verification disabled for local development`.
Default behavior keeps SSL verification enabled and uses `certifi`; a custom
bundle can be supplied with `JORADP_CA_BUNDLE=/path/to/ca.pem`.

## API checks

### Company domains

```bash
GET /api/core/company-domains/
```

### Admin pages

```bash
GET /api/core/admin/profile/
GET /api/core/admin/dashboard/
GET /api/core/admin/users/
GET /api/core/admin/users/<id>/
PATCH /api/core/admin/users/<id>/
GET /api/core/admin/companies/
POST /api/core/admin/companies/
GET /api/core/admin/companies/<id>/
PATCH /api/core/admin/companies/<id>/
GET /api/admin/scraper/sources/
GET /api/admin/scraper/runs/
POST /api/admin/scraper/cancel/
```

### Legal texts

```bash
POST /api/admin/scraper/run/
GET /api/regulatory/legal-texts/
GET /api/regulatory/legal-texts/?company=<company_id>
GET /api/regulatory/legal-texts/?company_domain=<company_domain_key>
GET /api/regulatory/legal-texts/?review_required=true
```

## Local debug scripts

```bash
cd backend
python scripts/debug_inspect_fr_issue.py data/joradp/txt/fr/2020/F2020020.txt
```

## Tests

### Parser tests

```bash
cd backend
python -m unittest tests.test_joradp_parser
python -m unittest tests.test_downloader
```

### Django tests

```bash
cd backend
python manage.py test apps.core.tests apps.alerts.tests apps.regulatory.tests
```

These require the configured PostgreSQL test database to be reachable.

## Known limitations

- Interministerial texts still persist only one authority slot.
- Some legal texts remain partially classified and are flagged for review.
- Company matching depends on `CompanyDomain`, not the old generic `Domain` model.
