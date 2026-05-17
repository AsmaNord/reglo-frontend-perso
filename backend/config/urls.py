from django.contrib import admin
from django.urls import path, include
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)
import os
import sib_api_v3_sdk
from sib_api_v3_sdk.rest import ApiException

# Views for the Documentation
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularRedocView,
    SpectacularSwaggerView,
)
from apps.regulatory.views import (
    AdminScraperCancelView,
    AdminScraperRunListView,
    AdminScraperRunView,
    AdminScraperSourceListView,
)
from django.http import HttpResponse


# FONCTION DE TEST VIA L'API HTTP DE BREVO
def trigger_test_email(request):
    # Configuration de la clé d'API récupérée depuis les variables d'environnement
    configuration = sib_api_v3_sdk.Configuration()
    configuration.api_key["api-key"] = os.getenv("EMAIL_HOST_PASSWORD")

    api_instance = sib_api_v3_sdk.TransactionalEmailsApi(
        sib_api_v3_sdk.ApiClient(configuration)
    )

    # Création du contenu du mail
    send_smtp_email = sib_api_v3_sdk.SendSmtpEmail(
        sender={"name": "REGLO Admin", "email": "asmaelmokretar19@gmail.com"},
        to=[{"email": "qrsxyztea@gmail.com"}],
        subject="Test REGLO via API HTTP Brevo",
        html_content="<h1>Succès !</h1><p>Si tu reçois ce mail, l'envoi via l'API HTTP fonctionne parfaitement et contourne le blocage de Render !</p>",
    )

    try:
        api_response = api_instance.send_transac_email(send_smtp_email)
        return HttpResponse(
            f"Email envoyé avec succès via API HTTP ! ID : {api_response.message_id}"
        )
    except ApiException as e:
        return HttpResponse(f"Erreur lors de l'envoi via API : {e}", status=500)


urlpatterns = [
    path("test-email-prod/", trigger_test_email),  # <--- ROUTE DE TEST
    path("admin/", admin.site.urls),
    # Authentication JWT
    path("api/token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    # Apps
    path("api/core/", include("apps.core.urls")),
    path("api/manager/", include("apps.core.manager_urls")),
    path(
        "api/admin/scraper/run/",
        AdminScraperRunView.as_view(),
        name="admin-scraper-run",
    ),
    path(
        "api/admin/scraper/runs/",
        AdminScraperRunListView.as_view(),
        name="admin-scraper-runs",
    ),
    path(
        "api/admin/scraper/sources/",
        AdminScraperSourceListView.as_view(),
        name="admin-scraper-sources",
    ),
    path(
        "api/admin/scraper/cancel/",
        AdminScraperCancelView.as_view(),
        name="admin-scraper-cancel",
    ),
    path("api/regulatory/", include("apps.regulatory.urls")),
    path("api/alerts/", include("apps.alerts.urls")),
    # --- DOCUMENTATION API  ---
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema"),
        name="swagger-ui",
    ),
    path("api/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
]
