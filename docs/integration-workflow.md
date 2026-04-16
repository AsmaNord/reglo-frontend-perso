# REGLO – Integration Workflow

## Overview

This branch (`feature/joradp-fr-integration`) represents a stable integration point between:

* JORADP scraper (PDF download)
* Text extraction pipeline
* Backend API (Django)
* Database storage

It is currently the only branch where the system works end-to-end.

---

## Purpose

The goal of this branch is to provide a **stable backend environment** for frontend development.

It allows:

* Testing real data flow
* Connecting frontend to live API endpoints
* Ensuring backend + database integration works correctly

---

## Branching Strategy

### Backend Development

Backend work (parser, extraction, improvements) is done in separate branches, such as:

* `feature/joradp-parser`
* `feature/joradp-preprocessing`

These branches may contain unstable or experimental code.

---

### Frontend Development

Frontend development should be done in a separate branch:

* `feature/frontend`

The frontend must rely only on stable API behavior.

---

### Integration Branch

* `feature/joradp-fr-integration`

This branch:

* Combines backend + API + database integration
* Is updated only through controlled merges
* Should remain stable at all times

---

## Workflow

1. Backend features are developed in isolated branches
2. Once stable, they are merged into the integration branch
3. Frontend connects only to the integration branch
4. Integration branch is used for testing and demos

---

## API Stability

To avoid breaking frontend integration:

* Existing API endpoints must remain stable
* New fields can be added (e.g., keywords, sector, institution)
* Breaking changes must be avoided or clearly communicated

---

## Current State

The system currently supports:

* Downloading JORADP issues
* Extracting text from PDFs
* Creating documents and versions in the database via API

Structured parsing (legal records extraction) is implemented but not yet integrated into the persistence layer.

---

## Notes

* Do not commit directly to the integration branch unless necessary
* Always test end-to-end flow after merging
* This branch is the reference for frontend-backend interaction

