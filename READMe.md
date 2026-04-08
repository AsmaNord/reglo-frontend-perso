# PR: Scraper Integration and Database Linking

This branch (`feature/scraper-integration`) implements the automated pipeline between the JORADP scraper and the PostgreSQL database via the Django REST API.

---

## 🚀 Setup Instructions

### 1. Database Initialization

PostgreSQL must be active on your system. Create the project database:

```sql
CREATE DATABASE reglo_db;
```

---

### 2. Environment Configuration

Create a `.env` file in the root directory (this file is ignored by Git):

```env
# Database Settings
DB_NAME=reglo_db
DB_USER=your_postgres_user
DB_PASSWORD=your_postgres_password
DB_HOST=127.0.0.1
DB_PORT=5432

# API Credentials
DJANGO_API_USER=admin
DJANGO_API_PASSWORD=reglosuperuser
```

---

### 3. Installation

Install all dependencies:

```bash
pip install -r requirements.txt
```

---

### 4. Migrations and Superuser

Apply schema changes and create the admin account:

```bash
python manage.py migrate
python manage.py createsuperuser
```

---

## ⚙️ Execution Pipeline

The scraper requires the backend to be running to persist data.

### Step 1: Start Backend

```bash
# Terminal 1
python manage.py runserver
```

### Step 2: Run Scraper

```bash
# Terminal 2
python -m reglo.cli issue --year 2017 --number 4 --language fr --force
```

---

## 🧠 Architecture Logic

### Parent-Child Relationship

The system handles multilingual journals using a two-tier model:

* **Document (Parent):** Represents the journal identity (issue number and year)
* **Document Version (Child):** Stores file, OCR text, and language

---

### Automated Document Mapping

The API uses `get_or_create` logic based on the unique JORADP URL:

* If the journal issue does not exist → the API creates the parent `Document`
* If it exists → the new version is linked to the existing document

---

## 🛠️ Troubleshooting

| Issue                 | Solution                                                        |
| --------------------- | --------------------------------------------------------------- |
| Connection Refused    | Ensure `runserver` is active on port 8000                       |
| SSL Certificate Error | Run: `sudo apt-get install --reinstall ca-certificates`         |
| Duplicate URL Error   | Run in Django shell: `Document.objects.filter(url="").delete()` |
| ModuleNotFoundError   | Run CLI from root directory using the `-m` flag                 |

---
