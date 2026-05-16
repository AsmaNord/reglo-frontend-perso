import os
import django

# Configuration de l'environnement Django
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from django.contrib.auth import get_user_model

try:
    User = get_user_model()
    username = "admin_reglo"
    email = "admin@reglo.dz"
    password = "MonMotDePasseSecurise2026!"  # Pense à le changer plus tard !

    if not User.objects.filter(username=username).exists():
        User.objects.create_superuser(username=username, email=email, password=password)
        print(">>> Superuser créé avec succès ! <<<")
    else:
        print(">>> Le superuser existe déjà. <<<")
except Exception as e:
    print(f">>> Erreur lors de la création du superuser : {e} <<<")
    # On ne bloque pas le build si le script échoue
