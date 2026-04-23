# Admin and Testing Workflow

## Current production model

- `CompanyDomain` is the active REGLO business-domain model.
- `Sector` is legacy support data and is now optional for company creation.
- `LegalTextRecord` stores normalized official metadata.
- `LegalTextDomainMatch` stores legal-text-to-company-domain relevance.
- `CompanyLegalTextMatch` stores legal-text-to-company relevance.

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

## API checks

### Company domains

```bash
GET /api/core/company-domains/
```

### Legal texts

```bash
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
```

### Django tests

```bash
cd backend
python manage.py test apps.core.tests apps.regulatory.tests
```

These require the configured PostgreSQL test database to be reachable.

## Known limitations

- Interministerial texts still persist only one authority slot.
- Some legal texts remain partially classified and are flagged for review.
- Company matching depends on `CompanyDomain`, not the old generic `Domain` model.
