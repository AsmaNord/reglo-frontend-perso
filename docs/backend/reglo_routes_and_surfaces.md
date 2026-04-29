# REGLO UI, API, and Admin Route Map

## Frontend UI Routes

These are the routes currently declared in `frontend/src/App.jsx`.

### Public UI

| Route | Page | Notes |
|---|---|---|
| `/` | Home | Public landing/home page |
| `/login` | Login | User login |
| `/signup` | Signup | Company manager signup |
| `/waiting` | WaitingRoom | Waiting/validation state |
| `/forgot-password` | ForgotPassword | Password reset request |
| `/password-reset-confirm/:uidb64/:token` | ResetPasswordConfirm | Password reset confirmation |
| `/accept-invitation/:token` | AcceptInvitation | Single-use team invitation acceptance |
| `/setup-password` | SetupPassword | Password setup flow |

### Manager/User UI

All routes below are protected by `ProtectedRoute` and rendered inside `ManagerLayout`.

| Route | Page | Data source |
|---|---|---|
| `/dashboard` | Dashboard | `/api/manager/dashboard/` |
| `/manager/regulations` | Veille Réglementaire | `/api/manager/legal-texts/` |
| `/manager/regulations/:id` | Legal text detail | `/api/manager/legal-texts/<match_id>/` |
| `/manager/tasks` | Tâches d'équipe | `/api/manager/tasks/` |
| `/manager/team` | Mon Équipe | `/api/manager/team/` |
| `/manager/performance` | Performances | `/api/manager/performance/` |
| `/manager/settings` | Paramètres | `/api/manager/settings/` |

### Admin UI

All routes below are protected by `ProtectedRoute` and rendered inside `AdminLayout`.

| Route | Page | Purpose |
|---|---|---|
| `/admin/dashboard` | AdminDashboard | Admin overview |
| `/admin/validation` | AdminValidation | User/company validation |
| `/admin/scraper` | AdminScraper | Scraper/admin ingestion UI |
| `/admin/companies` | AdminCompanies | Company administration UI |
| `/admin/users` | AdminUsers | User administration UI |

## Backend Root Routes

Declared in `backend/config/urls.py`.

| Route | Purpose |
|---|---|
| `/admin/` | Django admin |
| `/api/token/` | JWT token obtain |
| `/api/token/refresh/` | JWT token refresh |
| `/api/core/` | Core/auth/company/team APIs |
| `/api/manager/` | Manager-scoped MVP APIs |
| `/api/regulatory/` | Regulatory documents/legal-text APIs |
| `/api/alerts/` | Legacy alert APIs |
| `/api/schema/` | OpenAPI schema |
| `/api/docs/` | Swagger UI |
| `/api/redoc/` | Redoc API docs |

## Core API Routes

Declared in `backend/apps/core/urls.py`.

### Auth and Profile

| Method | Route | Purpose | Access |
|---|---|---|---|
| `GET` | `/api/core/me/` | Current user profile | Authenticated |
| `POST` | `/api/core/signup/` | Company signup | Public |
| `POST` | `/api/core/login/` | JWT login with app metadata | Public |
| `POST` | `/api/core/setup-password/` | Setup pending user password | Public |
| `POST` | `/api/core/password-reset/` | Request password reset email | Public |
| `POST` | `/api/core/password-reset-confirm/` | Confirm password reset | Public |

### Reference Data

| Method | Route | Purpose | Access |
|---|---|---|---|
| `GET` | `/api/core/sectors/` | List sectors | Public |
| `GET` | `/api/core/domains/` | List legacy domains | Public |
| `GET` | `/api/core/company-domains/` | List active company domains | Public |

### Core Admin / Back-office API

| Method | Route | Purpose | Access |
|---|---|---|---|
| `GET` | `/api/core/pending-users/` | List inactive/pending users | Admin/staff |
| `POST` | `/api/core/approve-user/<user_id>/` | Activate user and verify company | Admin |
| `GET` | `/api/core/companies/pending-verifications/` | List pending company verifications | Admin |
| `POST` | `/api/core/companies/<company_id>/review-verification/` | Approve/reject company verification | Admin |
| `POST` | `/api/core/companies/<company_id>/activate-subscription/` | Activate/suspend company subscription | Admin or manager |

### Legacy Team API

These routes remain for backward compatibility.

| Method | Route | Purpose | Access |
|---|---|---|---|
| `GET` / `POST` | `/api/core/invite-collaborator/` | Legacy invite/list endpoint | Manager |
| `GET` | `/api/core/my-team/` | Legacy team list | Authenticated company user |
| `DELETE` | `/api/core/delete-collaborator/<user_id>/` | Legacy collaborator delete | Authenticated |
| `PATCH` | `/api/core/update-role/<user_id>/` | Legacy role/domain assignment | Manager |
| `GET` / `POST` | `/api/core/team/invitations/` | Team invitations | Manager |
| `POST` | `/api/core/team/invitations/<invitation_id>/accept/` | Legacy accept invitation, requires token body | Public |
| `POST` | `/api/core/team/invitations/accept/<token>/` | Accept invitation from email link | Public |
| `PATCH` | `/api/core/team/members/<user_id>/assignments/` | Update member assignments | Manager |

## Manager API Routes

Declared in `backend/apps/core/manager_urls.py`.

These endpoints are company-scoped. A manager/user only sees data for `request.user.company`.

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/manager/dashboard/` | Dashboard counts and recent company activity |
| `GET` | `/api/manager/search/` | Company-scoped legal-text search |
| `GET` | `/api/manager/company-domains/` | Selected and available company domains |
| `PATCH` | `/api/manager/company-domains/` | Update company selected `CompanyDomain` list |
| `GET` | `/api/manager/legal-texts/` | Company legal-text feed from `CompanyLegalTextMatch`; supports `status` and `company_domain` filters |
| `GET` | `/api/manager/legal-texts/<match_id>/` | Company legal-text detail |
| `POST` | `/api/manager/legal-texts/<match_id>/assign/` | Assign a follow-up task to a company user |
| `PATCH` | `/api/manager/legal-text-matches/<match_id>/archive/` | Archive/hide a company match without deleting the original legal text |
| `GET` | `/api/manager/tasks/` | List company tasks |
| `PATCH` | `/api/manager/tasks/<task_id>/` | Update task status/report/review |
| `GET` | `/api/manager/team/` | List active members, pending invitations, and company domains |
| `GET` | `/api/manager/team/<user_id>/` | Active member profile/details |
| `POST` | `/api/manager/team/invite/` | Invite `LECTEUR` or `ANALYSTE` with assigned company domains |
| `PATCH` | `/api/manager/team/invitations/<invitation_id>/revoke/` | Cancel pending invitation |
| `PATCH` | `/api/manager/team/<user_id>/role/` | Change user role |
| `PATCH` | `/api/manager/team/<user_id>/domains/` | Change user assigned company domains |
| `PATCH` | `/api/manager/team/<user_id>/revoke/` | Disable user access |
| `DELETE` | `/api/manager/team/<user_id>/revoke/` | Disable user access |
| `GET` | `/api/manager/performance/?year=YYYY` | Year-scoped company and collaborator performance stats |
| `GET` | `/api/manager/settings/` | Manager service/company settings |
| `PATCH` | `/api/manager/settings/` | Update company/user settings; sensitive changes require confirmation |

### Manager Legal Text Filters

`GET /api/manager/legal-texts/` supports:

| Parameter | Example | Purpose |
|---|---|---|
| `status` | `?status=ARCHIVED` | Filter by `NEW`, `READ`, `ARCHIVED`, or `ALL`; `ALL` includes archived |
| `company_domain` | `?company_domain=industry_mines` | Filter by matched company-domain key |
| `search` | `?search=26-01` | Search manager-visible legal text fields |

The response includes `results`, `filters`, and supported `statuses`.

Status and domain filters compose together. `status=NEW&company_domain=energy_utilities` returns only new energy matches; `status=ARCHIVED&company_domain=industry_mines` returns only archived industry/mining matches.

### Manager Role Rule

The manager team UI can invite or assign only:

- `LECTEUR`
- `ANALYSTE`

`MANAGER` is a system-level role and is not assignable from the manager team screen.

Role/domain edits are only available after invitation acceptance. Pending invitations can only be revoked. `Licence Gratuite` is enforced server-side at 3 active users plus pending invitations.

### Manager-Safe Legal Text Fields

Manager legal-text endpoints expose official/business fields only:

- title, nature, institution, sector
- publication date, journal number/year, text reference
- clean legal content and matched company domains
- `is_reglo_verified` for the verified badge

They do not expose parser review internals such as review flags, confidence scores, reason codes, or `review_required`.

### Manager Global Search

`GET /api/manager/search/?q=<query>` searches only legal texts matched to `request.user.company`. It searches title, nature, institution, sector, text reference, and journal number/year, and returns links to `/manager/regulations/<match_id>`.

## Regulatory API Routes

Declared in `backend/apps/regulatory/urls.py` using DRF `DefaultRouter`.

Router resources expose the standard DRF actions:

- `GET /resource/`
- `POST /resource/`
- `GET /resource/<id>/`
- `PUT /resource/<id>/`
- `PATCH /resource/<id>/`
- `DELETE /resource/<id>/`

| Base Route | ViewSet | Purpose |
|---|---|---|
| `/api/regulatory/sources/` | `SourceViewSet` | Regulatory sources such as JORADP |
| `/api/regulatory/documents/` | `DocumentViewSet` | Journal/document records |
| `/api/regulatory/domains/` | `DomainViewSet` | Legacy regulatory domains |
| `/api/regulatory/sections/` | `SectionViewSet` | Document sections/articles |
| `/api/regulatory/document-versions/` | `DocumentVersionViewSet` | Extracted document versions; French creation triggers parsing/relevance |
| `/api/regulatory/legal-texts/` | `LegalTextRecordViewSet` | Legal text records with metadata and matches |

### Legal Text Query Parameters

`GET /api/regulatory/legal-texts/` supports:

| Parameter | Example | Purpose |
|---|---|---|
| `document_version` | `?document_version=1` | Filter legal texts by document version |
| `company` | `?company=1` | Filter legal texts matched to a company |
| `company_domain` | `?company_domain=industry_mines` | Filter by matched company domain key |
| `review_required` | `?review_required=true` | Filter review-required records |

### Document Query Parameters

`GET /api/regulatory/documents/` supports:

| Parameter | Example | Purpose |
|---|---|---|
| `lang` | `?lang=fr` | Filter documents by related version language |
| `domain` | `?domain=1` | Filter documents by legacy domain id |

## Alerts API Routes

Declared in `backend/apps/alerts/urls.py` using DRF `DefaultRouter`.

The alerts router is registered at `/api/alerts/`.

| Method | Route | Purpose |
|---|---|---|
| `GET` | `/api/alerts/` | List current user's alerts |
| `POST` | `/api/alerts/` | Create alert for current user |
| `GET` | `/api/alerts/<id>/` | Retrieve alert |
| `PUT` | `/api/alerts/<id>/` | Replace alert |
| `PATCH` | `/api/alerts/<id>/` | Update alert |
| `DELETE` | `/api/alerts/<id>/` | Delete alert |

## Django Admin Database Surfaces

Available under `/admin/`.

### Core Admin Models

| Model | Purpose |
|---|---|
| `User` | Application users |
| `Company` | Companies, registration number, verification, subscription, sectors, domains |
| `Sector` | Broad company activity categories and default domains |
| `Domain` | Legacy classification domains |
| `CompanyDomain` | MVP business relevance domains |
| `CompanyInvitation` | Team invitation records |

### Regulatory Admin Models

| Model | Purpose |
|---|---|
| `Source` | Regulatory source configuration |
| `Document` | Journal/document metadata |
| `DocumentVersion` | Extracted document text/version |
| `Section` | Document sections |
| `LegalTextRecord` | Parsed legal texts and official metadata |
| `LegalTextDomainMatch` | Legal text to company-domain relevance |
| `CompanyLegalTextMatch` | Company-specific legal text feed/match state |

### Alerts Admin Models

| Model | Purpose |
|---|---|
| `ClassificationRule` | Legacy domain classification rules |
| `Alert` | User alerts |
| `LLMGeneration` | Generated summaries/tasks |
| `Task` | Company/user follow-up tasks |

## MVP Model Rule

Use this rule when deciding which route/data source to use:

- `Sector`: broad activity category for signup/admin defaults.
- `CompanyDomain`: main relevance layer for manager UI and legal-text matching.
- `Domain`: legacy classification layer; keep for compatibility.
- `subscribed_domains`: legacy company/domain relation; do not expose in new manager UI unless required by old flows.

## Manager Data Flow

```mermaid
flowchart LR
    Company[Company] --> CompanyDomains[Company.company_domains]
    CompanyDomains --> CompanyDomain[CompanyDomain]
    LegalText[LegalTextRecord] --> DomainMatch[LegalTextDomainMatch]
    DomainMatch --> CompanyDomain
    CompanyDomain --> CompanyMatch[CompanyLegalTextMatch]
    CompanyMatch --> Feed[Manager legal text feed]
    CompanyMatch --> Task[Task]
    Task --> User[Assigned user]
```
