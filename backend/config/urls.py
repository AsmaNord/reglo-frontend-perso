from django.contrib import admin
from django.urls import path, include
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)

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

from django.core.mail import send_mail
from django.http import HttpResponse


def trigger_test_email(request):
    try:
        send_mail(
            "Test REGLO Prod",
            "Si tu reçois ce mail, l'étape 1 et l'étape 2 sont officiellement liées et fonctionnelles sur Render !",
            "asmaelmokretar19@gmail.com",
            ["qrsxyztea@gmail.com"],
            fail_silently=False,
        )
        return HttpResponse("Email envoyé avec succès ! Check ta boîte mail.")
    except Exception as e:
        return HttpResponse(f"Erreur lors de l'envoi : {str(e)}", status=500)


urlpatterns = [
    path("test-email-prod/", trigger_test_email),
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
    # Generate the file YAML for the API
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    # Interface Swagger UI
    path(
        "api/docs/",
        SpectacularSwaggerView.as_view(url_name="schema"),
        name="swagger-ui",
    ),
    # Interface Redoc
    path("api/redoc/", SpectacularRedocView.as_view(url_name="schema"), name="redoc"),
]
