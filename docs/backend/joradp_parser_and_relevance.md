# REGLO French JORADP Parser and Relevance Flow

## Scope

The backend now handles the full foundation needed for REGLO’s first product loop:

1. ingest one JORADP issue
2. parse and normalize one record per legal text
3. persist official metadata and review flags
4. map normalized JORADP metadata to REGLO company domains
5. persist legal-text-to-domain and legal-text-to-company matches

The parser remains structural-first. Business-domain mapping only runs after official metadata normalization.

## Parser flow

### `fr_issue.py`

- Splits the extracted issue text into logical pages using the repeated JORADP page header.
- Classifies each page as `cover`, `sommaire`, or `body`.
- Removes page chrome from body pages while preserving official page numbers.

### `fr_structure.py`

- Flattens body pages into one ordered line stream.
- Detects structural events line by line:
  - nature section headings
  - authority headings
  - legal text title starts
  - signature lines
- Maintains current structural context:
  - current nature section
  - current authority heading
  - current sector inferred from the current authority heading
- Creates one structured block per detected legal text.

### `fr_parser_utils.py`

- Cleans noisy extracted lines.
- Reconstructs wrapped titles.
- Extracts:
  - `nature`
  - `nature_key`
  - `text_reference`
  - `text_date`
  - explicit authority fallback from title or signer lines
- Prevents false positives from cited text references inside a body block.

### `fr_service.py`

- Converts one structured block into one normalized `LegalTextRecord` payload.
- Sets:
  - `nature`
  - `nature_key`
  - `institution_or_ministry`
  - `institution_key`
  - `sector`
  - `sector_key`
  - `text_reference`
  - `title`
  - `text_date`
  - `page_start`
  - `page_end`
  - `raw_text`

### `fr_pipeline.py`

- Orchestrates issue parsing end to end.
- `build_records_from_issue_text()` now returns normalized records built from structural blocks.
- `inspect_issue_structure()` is the debug entry point for page zoning and structural events.

### `service.py`

- Active CLI-facing JORADP service.
- `fetch_issue()` downloads the PDF, extracts text, runs OCR when requested, saves the extracted text, and runs the active French parser for French issues.
- `find_latest_issue()` uses the active downloader URL-existence checks.
- Archive modules under `sources/joradp/archive/` are reference-only and must not be imported by runtime production code.

## Official normalization

### `official_vocab.py`

Controlled vocabularies remain the source of truth for:

- official sectors
- official authorities and ministries
- official natures

Each normalized label has:

- canonical key
- canonical label
- aliases and historical variants

Normalization rules:

1. structural context wins
2. explicit title/body mentions are fallback support
3. keyword pattern guessing is only secondary and only in the business mapping layer
4. missing is preferable to wrong

## Metadata review layer

The persisted `LegalTextRecord` now includes:

- `metadata_confidence`
- `review_required`
- `review_flags`

These are computed after persistence from the presence or absence of the main official fields.

Examples of review flags:

- `missing_nature_key`
- `missing_text_date`
- `missing_institution_key`
- `missing_sector_key`
- `interministerial_authority_not_resolved`

This is not a replacement for better parsing. It is an explicit mechanism for cases where the official metadata remains incomplete.

## REGLO company domain model

### `CompanyDomain`

Added in `apps.core`.

Fields:

- `key`
- `label`
- `description`
- `aliases`
- `is_active`

This is the canonical REGLO business-domain layer. It is distinct from the old generic `Domain` model so the business relevance model stays explicit.

Current seeded company domains include:

- `public_governance`
- `research_innovation`
- `employment_hr`
- `healthcare_pharma`
- `agriculture_food_fisheries`
- `trade_customs`
- `industry_mines`
- `energy_utilities`
- `construction_real_estate`
- `transport_logistics`
- `finance_tax_audit`

### Company-side selection

Added in `apps.core`:

- `Company.company_domains`
- `User.assigned_company_domains`
- `CompanyInvitation.company_domains`
- `Sector.default_company_domains`

This supports:

- company domain selection during signup
- collaborator assignment by company domain
- later company dashboard and alert routing
- `Sector` remains for legacy support only and is no longer required for company creation

## JORADP metadata to REGLO domain mapping

### `domain_taxonomy.py`

Contains the mapping catalog and rule set.

Each rule can use:

- `sector_key`
- `institution_key`
- `nature_key`
- optional `title_patterns`
- optional `body_patterns`

Priority inside the mapping layer:

1. `sector_key`
2. `institution_key`
3. `nature_key`
4. title/body pattern support

The mapping layer never runs before official normalization.

### `apps/regulatory/services.py`

This module now handles:

- seeding `CompanyDomain`
- metadata review computation
- legal text to company domain matching
- legal text to company matching

Key functions:

- `ensure_company_domains_seeded()`
- `compute_metadata_review()`
- `get_company_domain_match_candidates()`
- `refresh_legal_text_relevance()`
- `refresh_company_legal_text_matches()`

## Persistence model for relevance

### `LegalTextRecord`

Now stores:

- normalized official metadata
- metadata confidence
- review flags

### `LegalTextDomainMatch`

Persists the relationship:

- one legal text
- one matched `CompanyDomain`
- match confidence
- reason codes
- reason detail
- primary-match flag

### `CompanyLegalTextMatch`

Persists the relationship:

- one legal text
- one matched company
- confidence
- matched company domain keys
- reason codes
- review flag

This allows the backend to answer:

- which REGLO company domains a legal text belongs to
- which companies are concerned by that legal text

## Ingestion flow

The document-version ingestion path now works as follows:

1. scraper or API saves one `DocumentVersion`
2. parser extracts structured legal texts
3. each `LegalTextRecord` is created
4. review confidence and review flags are computed
5. `LegalTextDomainMatch` rows are created
6. `CompanyLegalTextMatch` rows are created from company-domain intersection

This happens in the `DocumentVersionSerializer.create()` flow.

## API surface for frontend

### Core

- `GET /api/core/company-domains/`
  Returns active REGLO company domains.

Current user and company serializers now expose company-domain fields:

- `company.company_domains`
- `user.assigned_company_domains`

Signup and invitation payloads support:

- `company_domain_ids`

### Regulatory

- `GET /api/regulatory/legal-texts/`
- `GET /api/regulatory/legal-texts/?company=<company_id>`
- `GET /api/regulatory/legal-texts/?company_domain=<company_domain_key>`
- `GET /api/regulatory/legal-texts/?document_version=<id>`
- `GET /api/regulatory/legal-texts/?review_required=true`

Each legal text response now includes:

- official metadata
- review flags and confidence
- matched company domains
- matched companies

## Local inspection

Parser inspection:

```bash
cd backend
python scripts/debug_inspect_fr_issue.py data/joradp/txt/fr/2020/F2020020.txt
```

Parser unit tests:

```bash
cd backend
python -m unittest tests.test_joradp_parser
```

CLI service wiring test:

```bash
cd backend
python -m unittest tests.test_cli
```

## What is guaranteed now

- one structural block per detected legal text
- normalized official metadata fields persisted when resolvable
- review flags persisted when key metadata is incomplete
- canonical REGLO company domains persisted
- legal texts matched to one or more REGLO company domains
- companies matched by domain intersection
- company/legal-text matches refreshed when `Company.company_domains` changes
- frontend-readable API payloads for legal text metadata and relevance

## Current limitations

- Interministerial texts still persist only one authority key. The system can flag them for review but does not yet store multi-authority structure.
- Some individual decrees do not expose a reliable official authority or sector in the published structure. These stay partially classified and are marked for review.
- Domain mapping rules are explicit and conservative. Coverage will improve as more real issues are added to the fixture set.
- The legacy `Domain` model still exists beside `CompanyDomain`. This is intentional to avoid breaking unrelated parts of the current backend, but the business-relevance path should use `CompanyDomain`.

## Next improvements

- Add multi-authority persistence for interministerial and joint texts.
- Expand rule coverage with more sample issues across years and sectors.
- Add domain-review tooling for analysts to confirm or override edge-case matches.
- Use Arabic/French cross-validation where both versions exist.
