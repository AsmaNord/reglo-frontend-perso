# REGLO: Development Workflow Guide

We are now using a **Monorepo structure** and a `dev` branch as our shared workspace.  
The `main` branch is reserved for **final, stable releases only**.

---

## 📂 Project Structure


REGLO/
├── backend/ # Django, Scraper, Python scripts, Requirements
└── frontend/ # React (Vite), Components, Package.json


---

## 1. Initial Sync (Do this NOW)

To update your local environment to the new structure:

```bash
git checkout dev
git pull origin dev
2. Daily Workflow (The "Feature Branch" Rule)

❗ Never code directly on dev. Always create a small branch for each task.

Step 1: Update your local dev
git checkout dev
git pull origin dev
Step 2: Create your task branch
git checkout -b feature/short-task-name
Step 3: Commit your changes
git add .
git commit -m "brief description of work"
Step 4: Push to GitHub
git push origin feature/short-task-name
3. Merging (Pull Requests)

Once your task is finished:

Go to GitHub
Open a Pull Request (PR) from your feature branch to the dev branch
Wait for review
Merge into dev
💡 Key Technical Reminders
📁 File Paths

Since we moved everything, always run backend commands from:

cd backend/

Then execute:

python manage.py ...

📦 Dependencies
If the Backend changes:
pip install -r requirements.txt
If the Frontend changes:
npm install