# REGLO Legal Text, Domain, and Company Pipeline

## Purpose

This document explains how the backend connects JORADP legal texts, official metadata, REGLO company domains, companies, users, alerts, and tasks.

The important separation is:

- `Domain`: legacy regulatory-domain model used by older alert/classification code.
- `CompanyDomain`: current REGLO business-domain model used for legal-text relevance, company selection, collaborator assignment, and company/legal-text matching.

## High-level Diagram

```mermaid
flowchart TD
    JORADP[JORADP PDF issue] --> Download[download_pdf / extract_text / optional OCR]
    Download --> Version[DocumentVersion]
    Document[Document] --> Version
    Source[Source] --> Document

    Version --> Parser[French JORADP parser]
    Parser --> Pages[fr_issue: pages and zones]
    Pages --> Structure[fr_structure: headings, authorities, legal text blocks]
    Structure --> Normalize[fr_service + official_vocab: normalized official metadata]
    Normalize --> LegalText[LegalTextRecord]

    LegalText --> Review[compute_metadata_review]
    Review --> LegalText

    Taxonomy[domain_taxonomy rules] --> DomainMatchService[get_company_domain_match_candidates]
    BusinessCatalog[apps/core/business_sectors.py] --> Seed[ensure_company_domains_seeded]
    Seed --> CompanyDomain[CompanyDomain]
    CompanyDomain --> DomainMatchService
    LegalText --> DomainMatchService
    DomainMatchService --> LegalTextDomainMatch[LegalTextDomainMatch]

    CompanyDomain --> Company[Company.company_domains]
    Company --> User[User.company]
    CompanyDomain --> AssignedDomains[User.assigned_company_domains]
    CompanyDomain --> InvitationDomains[CompanyInvitation.company_domains]
    CompanyDomain --> SectorDefaults[Sector.default_company_domains]

    LegalTextDomainMatch --> CompanyMatchService[refresh_legal_text_relevance / refresh_company_legal_text_matches]
    Company --> CompanyMatchService
    CompanyMatchService --> CompanyLegalTextMatch[CompanyLegalTextMatch]

    LegalText --> RegulatoryAPI[GET /api/regulatory/legal-texts/]
    LegalTextDomainMatch --> RegulatoryAPI
    CompanyLegalTextMatch --> RegulatoryAPI
    CompanyDomain --> CoreAPI[GET /api/core/company-domains/]

    Version --> Alert[Alert]
    LegacyDomain[Domain] --> ClassificationRule[ClassificationRule]
    ClassificationRule --> Alert
    Alert --> LLM[LLMGeneration]
    LLM --> Task[Task]
    Alert --> Task
```

## Core Entities

### Source, Document, and DocumentVersion

`Source` identifies where documents come from, for example JORADP.

`Document` is the journal-level object. It stores the source, title, URL, publication date, content type, and optional journal year/number.

`DocumentVersion` stores one extracted version of a document:

- extracted text
- extraction method
- PDF path
- language
- version hash

For French versions, creating a `DocumentVersion` through `DocumentVersionSerializer.create()` triggers parsing and relevance persistence.

### LegalTextRecord

`LegalTextRecord` is one legal text extracted from a JORADP issue. It belongs to one `DocumentVersion`.

It stores normalized official metadata:

- source and language
- issue year, journal number, publication date
- official sector and `sector_key`
- official institution/ministry and `institution_key`
- nature and `nature_key`
- text reference and text date
- title and normalized title
- page range
- raw extracted block
- keywords

It also stores review state:

- `metadata_confidence`
- `review_required`
- `review_flags`

The review layer is conservative. Missing important metadata is flagged instead of guessed.

### CompanyDomain

`CompanyDomain` is the current REGLO business relevance layer. Business-facing company domains and sector defaults are seeded from the core app (`apps/core/business_sectors.py` and migration `0012_seed_business_sectors.py`).

Parser vocab remains separate: `reglo/sources/joradp/official_vocab.py` contains official JORADP sectors used for metadata parsing only and must not be changed for onboarding/UI business sectors.

Runtime relevance seeding also delegates to the core business-domain catalog. This avoids drift between onboarding domains and legal-text matching domains.

Examples:

- `public_governance`
- `research_innovation`
- `employment_hr`
- `healthcare_pharma`
- `trade_customs`
- `finance_tax_audit`

Companies choose these domains during signup, managers assign them to collaborators, and legal texts are matched against them.

### Company, User, Sector, and Invitation

`Company.company_domains` defines the business areas that concern a company.

`User.assigned_company_domains` defines which company domains a collaborator is responsible for.

`CompanyInvitation.company_domains` carries the same domain assignment during invitation.

Current gap: `InvitationAcceptanceSerializer.save()` copies `invitation.domains` into `user.assigned_domains`, but it does not yet copy `invitation.company_domains` into `user.assigned_company_domains`.

`Sector.default_company_domains` auto-selects company domains when a company signs up with business sectors. The company can later edit `Company.company_domains` manually from manager settings.

`Sector` and `Domain` still exist for backward compatibility, but the current relevance path uses `CompanyDomain`.

## Parser Flow

The CLI-facing JORADP service is `reglo/sources/joradp/service.py`.

1. `generate_url()` builds the official JORADP PDF URL.
2. `fetch_issue()` downloads the PDF, extracts text, optionally runs OCR, saves text locally, and parses French issues.
3. `fr_pipeline.build_records_from_issue_text()` orchestrates French parsing.
4. `fr_issue.py` splits extracted text into logical pages and classifies pages as cover, sommaire, or body.
5. `fr_structure.py` walks body lines and detects:
   - nature section headings
   - authority headings
   - title starts
   - signature lines
6. `fr_service.py` converts each structured block into a normalized parser `LegalTextRecord` payload.
7. `official_vocab.py` supplies canonical official sectors, authorities, and nature labels.

The parser is structural-first. Official headings and authorities are trusted before title/body fallback logic.

## Persistence Flow

The main persistence flow is inside `apps/regulatory/serializers.py`.

When a French `DocumentVersion` is created:

1. The serializer links or creates the parent `Document`.
2. It calls `ensure_company_domains_seeded()`.
3. It calls `build_records_from_issue_text()`.
4. For each parsed legal text, it creates a Django `LegalTextRecord`.
5. It calls `refresh_legal_text_relevance(legal_record)`.

`refresh_legal_text_relevance()` then:

1. computes metadata confidence and review flags
2. deletes old domain/company matches for that legal text
3. creates `LegalTextDomainMatch` rows
4. creates `CompanyLegalTextMatch` rows for companies whose selected domains intersect with the matched legal-text domains

## Domain Matching

The domain mapping rules live in `reglo/sources/joradp/domain_taxonomy.py`.

Each rule targets one `CompanyDomain` and can match on:

- `sector_key`
- `institution_key`
- `nature_key`
- title patterns
- body patterns

The matching service is intentionally conservative:

- structural matches from `sector_key` or `institution_key` are required
- `nature_key`, title patterns, and body patterns only add support
- pattern-only matches are ignored

`LegalTextDomainMatch` persists the result:

- legal text
- company domain
- confidence
- reason codes
- reason details
- primary-match flag

## Company Matching

`CompanyLegalTextMatch` connects a legal text to a company.

A company is matched when:

1. the legal text has one or more `LegalTextDomainMatch` rows
2. the company has at least one selected `CompanyDomain`
3. the two domain sets intersect

The persisted match stores:

- company
- legal text
- confidence
- matched domain keys
- reason codes
- whether review is required

When `Company.company_domains` changes, `apps/regulatory/signals.py` listens to the many-to-many change and refreshes that company's legal-text matches.

## API Flow

Core exposes company-domain data:

- `GET /api/core/company-domains/`

Regulatory exposes legal texts and relevance data:

- `GET /api/regulatory/legal-texts/`
- `GET /api/regulatory/legal-texts/?company=<company_id>`
- `GET /api/regulatory/legal-texts/?company_domain=<company_domain_key>`
- `GET /api/regulatory/legal-texts/?document_version=<id>`
- `GET /api/regulatory/legal-texts/?review_required=true`

Each legal text response includes:

- official metadata
- metadata confidence and review flags
- matched company domains
- matched companies
- sections from the parent document version

## Alerts and Tasks

The alerts app is still mostly connected to the older `Domain` and `ClassificationRule` model.

Current alert chain:

1. `ClassificationRule` belongs to legacy `Domain`.
2. `Alert` belongs to a `DocumentVersion` and optionally a rule.
3. `LLMGeneration` belongs to an alert and stores generated summaries/tasks.
4. `Task` belongs to an alert, can reference an LLM generation, and is assigned to a user.

This means there are currently two parallel concepts:

- legal-text relevance: `CompanyDomain`, `LegalTextDomainMatch`, `CompanyLegalTextMatch`
- older alert classification: `Domain`, `ClassificationRule`, `Alert`

Future alert routing should probably use `CompanyLegalTextMatch` and `User.assigned_company_domains` so alerts can be targeted to the companies and collaborators actually concerned by each legal text.

## Implementation Notes

Observed code-level notes to keep in mind for the next backend pass:

- `DocumentVersionSerializer.create()` can create a `Source` with only `name="joradp"`, while the `Source` model also requires `base_url` and `source_type`.
- `DocumentSerializer.create()` creates raw `DocumentVersion` rows directly, so it does not run the parser/relevance logic in `DocumentVersionSerializer.create()`.
- `InvitationAcceptanceSerializer.save()` should likely copy `company_domains` to the accepted user's `assigned_company_domains`.
- Alert routing still uses legacy `Domain`/`ClassificationRule` rather than `CompanyLegalTextMatch`.

## End-to-end Summary

The intended product loop is:

1. JORADP PDF is downloaded and extracted.
2. A `DocumentVersion` stores the extracted text.
3. The French parser creates one legal-text record per detected legal text.
4. Official metadata is normalized with controlled vocabularies.
5. Metadata quality is scored and incomplete records are flagged for review.
6. Mapping rules convert official metadata into REGLO `CompanyDomain` matches.
7. Companies are matched by intersection with their selected company domains.
8. APIs expose legal texts, matched domains, matched companies, and review state to the frontend.
9. Alerts/tasks can build on this relevance layer, although the current alert app still uses the older `Domain` rule model.
