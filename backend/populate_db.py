import requests
from pathlib import Path
from reglo.sources.joradp.fr_pipeline import build_records_from_issue_text

# Configuration
SAMPLE_PATH = Path("data/joradp/txt/fr/2024/F2024001.txt")
YEAR = 2024
API_URL = "http://127.0.0.1:8000/api/regulatory/legal-texts/"

# --- NETTOYAGE DU TOKEN ---
# On utilise .strip() pour enlever les espaces ou retours à la ligne invisibles
RAW_TOKEN = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJ0b2tlbl90eXBlIjoiYWNjZXNzIiwiZXhwIjoxNzc3MDY5MTU3LCJpYXQiOjE3NzcwNjg4NTcsImp0aSI6ImQ1OGViMjY4MTdhZjQyOGFiNjM4ZjVkMjg2M2UyY2Q1IiwidXNlcl9pZCI6IjI1In0.jzdG5aps80Uieh18DEy8VMLb6CMiSFIDlDFO4i3_gO8" # Ton token ici
TOKEN = RAW_TOKEN.strip()

def send_to_django():
    if not SAMPLE_PATH.exists():
        print(f"Erreur : Le fichier {SAMPLE_PATH.resolve()} est introuvable.")
        return

    print(f"Lecture de {SAMPLE_PATH}...")
    sample_text = SAMPLE_PATH.read_text(encoding="utf-8")
    
    records = build_records_from_issue_text(sample_text, YEAR)
    
    headers = {
        "Authorization": f"Bearer {TOKEN}",
        "Content-Type": "application/json"
    }

    print(f"Envoi de {len(records)} textes vers Django...\n")

    for rec in records:
        # On prépare les données pour matcher ton LegalTextRecordSerializer
        data = {
            "title": rec.title[:255] if rec.title else "Sans titre",
            "text_reference": rec.text_reference or "REF-INCONNUE",
            "sector": rec.sector or "Général",
            "language": "fr",
            "publication_date": f"{YEAR}-01-01",
            "raw_text": rec.raw_text or "", # On envoie le texte brut
            "document_version": 3,  # Remplace 1 par l'ID d'un document existant dans ta DB
            "review_required": True
        }
        
        try:
            response = requests.post(API_URL, json=data, headers=headers)
            
            if response.status_code == 201:
                print(f"Ajouté : {data['text_reference']}")
            else:
                print(f"Erreur {response.status_code} pour {data['text_reference']}")
                # Si la réponse est du JSON, on l'affiche (c'est l'erreur de validation)
                # Si c'est du HTML (erreur 500), on n'affiche que le début
                if "application/json" in response.headers.get("Content-Type", ""):
                    print(f"   Détails : {response.json()}")
                else:
                    print(f"   Détails : Erreur serveur (500). Vérifie les logs de ton terminal Django.")
        
        except Exception as e:
            print(f"Erreur de connexion : {e}")

if __name__ == "__main__":
    send_to_django()