# REGLO Git Workflow Rules

## Branch Structure
- `main`: Production-ready code ONLY. Protected.
- `dev`: Integration branch. All feautures merge here first.
- `feature/<description>`: Your work branches (e.g., `feature/ingestion-anpdp`)
- `fix/<description>`: Bug fixes
- `hotfix/<description>`: Critical production fixes

## Workflow Rules
1. **Never commit directly to `main` or `dev`**
2. **Always create feature branches from `dev`**:
```bash
git checkout dev
git pull origin dev
git checkout -b feature/you-feature-name
```

3. **One feature per branch: Don't mix "auth" and "pdf-extraction" in same branch**
4. **Commit messages must follow Conventional Commits (see below)**
5. **Pull Request required: No direct pushes to `dev` or `main`**
6. **Peer review mandatory: Partner must approve your PR before merge**

## Conventional Commits Format
```plain

<type>(<scope>): <description>

[optional body]

[optional footer]

```
### Types:
* `feat`: New feature (e.g., `feat(ingestion): add ANPDP connecter`)
* `fix`: Bug fix (e.g., `fix(extraction): handle corrupted PDFs`)
* `docs`: Documentation changes
* `style`: Code formatting (no logic change)
* `refactor`: Code restructing
* `test`: Adding tests
* `chore`: Maintenance tasks

### Examples:
```plain
feat(db): add document-versions table with hash indexing

Implements versioning shema for change detection.
Includes migration 0002_documentversion.

Closes #4
```

### Daily Workflow
1. Start day: `git checkout dev && git pull origin dev`
2. Create feature branch: `git checkout -b feature/what-you-build`
3. Work, commit, push
4. Create PR to `dev` via GitHub/GitLab
5. Request review from partner
6. After approval: Squash & Merge
7. Delete feature branch locally: `git branch -d feature/name`

### File Ownership (To Avoid Conflicts)
**Partner A** (Data Pipeline): `/backend/ingestion/`, `/backend/workers/`, `/backend/documents/`

**Partner B** (Core App): `/backend/core/`, `/backend/api/`, `/backend/tasks/`
**Shared**: `/backend/config/`, database migrations (coordinate), models

### Conflict Resolution
If you edit same file:

1. Communicate immediately (Telegram/Signal)
2. Person who needs it less rebases: `git rebase dev`
3. Resolve conflicts together via pair programming
