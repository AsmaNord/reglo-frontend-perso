# Manager MVP Domain Model and Data Flow

## Final MVP Rule

REGLO now treats parser metadata and product onboarding as separate layers:

- Parser sectors in `backend/reglo/sources/joradp/official_vocab.py`: official JORADP metadata used only by the parser. Do not edit these for product onboarding.
- Core `Sector`: broad company-facing activity category used during signup and settings.
- `CompanyDomain`: business relevance category used for legal-text matching, company feeds, manager assignment, team permissions, and performance.
- `Domain`: legacy alert/classification category kept for backward compatibility only.

Manager-facing UI must use `CompanyDomain`, not `Domain` or `subscribed_domains`.

## Business Sector Seed

Business sectors are seeded in the core app, not in parser vocabulary:

- seed helper: `backend/apps/core/business_sectors.py`
- data migration: `backend/apps/core/migrations/0012_seed_business_sectors.py`

The seed is idempotent and uses `update_or_create` for `CompanyDomain` and `Sector`.

Seeded business sectors:

- Energie et utilités -> `energy_utilities`, `oil_gas`, `electricity`
- Industrie et mines -> `industry_mines`, `industrial_regulation`
- Finance, fiscalité et audit -> `finance_tax_audit`, `banking`, `insurance`, `taxation`
- Transport et logistique -> `transport_logistics`
- Construction et immobilier -> `construction_real_estate`
- Agriculture et agroalimentaire -> `agriculture_food_fisheries`
- Commerce et douanes -> `trade_customs`, `taxation`
- Santé et pharmaceutique -> `healthcare_pharma`
- Télécom et numérique -> `telecom_digital`
- Emploi et RH -> `employment_hr`
- Environnement -> `environment`
- Recherche et innovation -> `research_innovation`

## Company Creation

Required signup inputs:

- company name
- selected sectors, when available

Optional input:

- explicit `company_domain_ids`
- registration number

If registration number is missing, the backend generates a unique value:

```text
REGLO-COMP-YYYYMMDD-XXXX
```

When sectors are selected, the backend initializes `Company.company_domains` from each sector's `default_company_domains`. The manager can later adjust these company domains.

`subscribed_domains` remains available for old code paths but should not be exposed in the manager flow.

## Legal Text Matching Flow

```mermaid
flowchart LR
    LegalText[LegalTextRecord] --> DomainMatch[LegalTextDomainMatch]
    DomainMatch --> CompanyDomain[CompanyDomain]
    CompanyDomain --> Company[Company.company_domains]
    Company --> CompanyMatch[CompanyLegalTextMatch]
    CompanyMatch --> ManagerFeed[Manager legal text feed]
```

The matching chain remains:

```text
LegalTextRecord -> LegalTextDomainMatch -> CompanyDomain -> CompanyLegalTextMatch -> Company feed
```

Managers never delete global legal texts from the feed. The archive action sets `CompanyLegalTextMatch.status = ARCHIVED` for that company only.

## Manager API Flow

Manager endpoints are company-scoped under `/api/manager/`.

- `GET /api/manager/dashboard/`
- `GET /api/manager/search/?q=<query>`
- `GET /api/manager/company-domains/`
- `PATCH /api/manager/company-domains/`
- `GET /api/manager/legal-texts/`
- `GET /api/manager/legal-texts/<match_id>/`
- `POST /api/manager/legal-texts/<match_id>/assign/`
- `PATCH /api/manager/legal-text-matches/<match_id>/archive/`
- `GET /api/manager/tasks/`
- `PATCH /api/manager/tasks/<task_id>/`
- `GET /api/manager/team/`
- `GET /api/manager/team/<user_id>/`
- `POST /api/manager/team/invite/`
- `PATCH /api/manager/team/<user_id>/role/`
- `PATCH /api/manager/team/<user_id>/domains/`
- `PATCH /api/manager/team/<user_id>/revoke/`
- `DELETE /api/manager/team/<user_id>/revoke/`
- `PATCH /api/manager/team/invitations/<invitation_id>/revoke/`
- `GET /api/manager/performance/`
- `GET /api/manager/settings/`
- `PATCH /api/manager/settings/`

All these endpoints restrict reads and writes to `request.user.company`.

## Manager UI Data Flow

### Dashboard

Uses `/api/manager/dashboard/`.

- `Lois suivies`: count of non-archived `CompanyLegalTextMatch`
- `Alertes critiques`: new company matches plus late company tasks; parser confidence is not exposed
- `Conformité`: validated tasks divided by total company tasks
- `Membres actifs`: active collaborators, excluding the manager
- latest activity: recent legal texts, assigned tasks, completed/validated tasks, pending invitations, and read/archived matches

The dashboard activity list returns clickable items with:

- `type`
- `title`
- `date`
- `status`
- `url`

### Veille Réglementaire

Uses `/api/manager/legal-texts/`.

The table displays company-matched legal texts from `CompanyLegalTextMatch`, not all `LegalTextRecord` rows.

Archive hides a match for the company and does not delete `LegalTextRecord`.

Supported feed filters:

- `status=ALL` for Tous, including archived matches
- `status=NEW` for Nouveau
- `status=READ` for Lu
- `status=ARCHIVED` for Archivé
- `company_domain=<company_domain_key>`
- `search=<query>`

The API also returns filter options scoped to the manager company or to the collaborator's assigned company domains.

Filters compose server-side. For example:

- `status=NEW&company_domain=energy_utilities` returns only new matches in that company domain.
- `status=ARCHIVED&company_domain=industry_mines` returns only archived industry/mining matches.
- `status=ALL&company_domain=industry_mines` returns every status for that domain.

### Legal Text Detail

Uses `/api/manager/legal-texts/<match_id>/`.

Displays manager-safe business/legal fields:

- title
- nature
- institution
- sector
- publication date
- journal number/year
- text reference
- page range
- clean legal text content
- matched company domains
- existing company tasks and assignable collaborators

Manager payloads must not include parser-only fields such as `review_required`, confidence scores, review flags, reason codes, or metadata confidence. The frontend may show `Document vérifié par REGLO` only when the safe `is_reglo_verified` boolean is true.

Task assignment uses `/api/manager/legal-texts/<match_id>/assign/`.

### Tâches d'équipe

Uses `/api/manager/tasks/` and `/api/manager/tasks/<task_id>/`.

Tasks are linked to:

- company
- legal text
- company legal-text match
- assigned user

Task statuses:

- `pending`
- `in_progress`
- `completed`
- `validated`
- `rejected`

Managers can validate completed tasks or request correction.

### Mon Équipe

Uses `/api/manager/team/` and related team endpoints.

Managers can:

- review and update the company's selected company domains through the manager API
- invite collaborators
- assign company domains
- view pending invitations
- change roles
- revoke user access
- cancel pending invitations

Manager UI invitation roles are limited to:

- `LECTEUR`
- `ANALYSTE`

`MANAGER` is not assignable from the manager team UI.

Pending invitations and active users are separate:

- pending invitations can only be revoked
- role/domain changes are allowed only after the invited user accepts and becomes an active user
- active members are returned with profile data, assigned company domains, joined date, last login when available, and task statistics

Free-license enforcement is server-side. `Licence Gratuite` allows at most 3 active company users plus pending invitations. The backend returns a clear validation error when the limit is reached.

Invitation acceptance uses a single-use token link:

- email link: `${FRONTEND_URL}/accept-invitation/<token>`
- API endpoint: `POST /api/core/team/invitations/accept/<token>/`
- old id-based acceptance requires the token in the request body
- accepted invitations move to `ACCEPTED` and leave the pending list
- acceptance copies `CompanyInvitation.company_domains` to `User.assigned_company_domains`

Local development uses Django's console email backend by default. Set SMTP environment variables for real email delivery.

### Paramètres

Uses `/api/manager/settings/`.

Managers can update:

- company name
- company sectors
- company domains
- legacy subscribed domains
- manager first/last name
- manager email

Sensitive updates require `confirm=true`. Changing manager email also requires `current_password`. The manager UI exposes company name, sectors, company domains, and manager identity fields; legacy `subscribed_domains` remain API-compatible but are not part of the primary manager UI.

### Performances

Uses `/api/manager/performance/`.

The endpoint accepts `?year=YYYY`, defaults to the current year, and returns:

- one company summary for that year
- one card/table row per active collaborator

Managers are excluded from collaborator ranking.

Per collaborator metrics:

- total tasks
- completed or validated tasks
- validated tasks
- in-progress/pending/rejected tasks
- late tasks
- completion percentage

### Global Search

Uses `/api/manager/search/?q=<query>`.

Search is scoped to `request.user.company` and returns only `CompanyLegalTextMatch` rows visible to the current user. Search fields include:

- title and normalized title
- nature
- institution
- sector
- text reference
- journal number and year

Global search results navigate to `/manager/regulations/<match_id>`. The Veille Réglementaire page also applies the same search through `GET /api/manager/legal-texts/?search=<query>`.

## Legacy Remaining

The alert app still uses:

- `Domain`
- `ClassificationRule`
- `Alert`

This remains for compatibility. The next clean integration step is to route alerts from `CompanyLegalTextMatch` and `User.assigned_company_domains`.
