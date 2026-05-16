import os
import django

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
django.setup()

from django.contrib.auth import get_user_user_model

User = get_user_user_model()
username = "admin_reglo"
email = "admin@reglo.org"
password = "reglosuperuser"

if not User.objects.filter(username=username).exists():
    User.objects.create_superuser(username=username, email=email, password=password)
    print(">>> Superuser créé avec succès ! <<<")
else:
    print(">>> Le superuser existe déjà. <<<")
