# REGLO Backend Handoff

## 1. Current REGLO capabilities

### Legal text ingestion and parsing

REGLO currently supports:

- ingestion of French JORADP issues into `DocumentVersion`
- structural parsing of one issue into individual legal texts
- extraction and persistence of official metadata per legal text:
  - `nature`
  - `nature_key`
  - `institution`
  - `institution_key`
  - `sector`
  - `sector_key`
  - `text_reference`
  - `title`
  - `text_date`
  - `page_start`
  - `page_end`
  - `raw_text`
- metadata confidence and review flags on parsed legal texts

### Company and company-domain support

REGLO currently supports:

- company signup
- company verification state
- subscription activation state
- canonical `CompanyDomain` business domains
- company selection of one or more `CompanyDomain` values
- collaborator invitation
- collaborator assignment to company domains

`Sector` still exists in the backend, but `CompanyDomain` is the active business relevance model.

### Matching and relevance

REGLO currently supports:

- mapping normalized legal text metadata to one or more `CompanyDomain` values
- persistence of `LegalTextDomainMatch`
- persistence of `CompanyLegalTextMatch`
- recomputation of company/legal-text matches when company domains change
- review flagging when metadata is incomplete or uncertain

### API/backend support available now

The backend currently exposes support for:

- company signup and login
- company verification and subscription state
- company domain listing
- legal text listing with auth
- legal text filtering by:
  - company
  - company domain
  - document version
  - review-required status
- legal text responses that include:
  - official metadata
  - review flags and confidence
  - matched company domains
  - matched companies

## 2. Frontend features already possible right now

The current backend is sufficient to build these frontend features now:

- company signup with company-domain selection
- company verification waiting flow
- admin company verification views if the frontend chooses to expose them
- legal text list view
- legal text detail view
- filtered legal text views by company or company domain
- review-required legal text view
- matched-domain display on each legal text
- matched-company display on each legal text
- collaborator invitation and collaborator domain-assignment UI

These features can be built from existing backend data without waiting for parser-internal changes.

## 3. Backend work still remaining

Concrete backend work still remaining:

- improve domain-matching quality and reduce residual false positives
- expand parser fixtures across more JORADP issues and years
- handle interministerial and multi-authority texts more explicitly
- add analyst override/review flows for metadata and domain matches
- add notification dispatch pipeline based on company/legal-text matches
- complete the payment/licensing flow beyond the current subscription state model
- implement LLM task suggestion persistence and assignment workflow
- strengthen reporting and auditability around relevance decisions

## 4. Future frontend scope

Frontend features planned later but not fully supported yet by backend include:

- alerts dashboard with real notification lifecycle
- analyst/admin review tools for parser and matching corrections
- richer collaborator assignment UX with override history
- company-specific monitoring dashboard with alert status and actions
- task suggestion, task assignment, and follow-up workflow
- analytics and reporting views
- advanced admin operations around domain mapping quality

## 5. Short roadmap

### Ready now

- company signup and verification state handling
- company-domain selection
- legal text ingestion and structural parsing
- normalized legal text metadata display
- legal text to company-domain matching
- legal text to company matching
- authenticated legal text API for frontend consumption

### Next backend priorities

- improve matching precision
- expand parser and matching fixtures
- add override/review tooling
- implement notification pipeline on top of `CompanyLegalTextMatch`
- harden interministerial handling

### Later product scope

- alerts dashboard and alert actions
- task generation and assignment
- analytics/reporting
- deeper admin tooling
- fully completed subscription/payment workflow
