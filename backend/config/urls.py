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

urlpatterns = [
    path("admin/", admin.site.urls),
    # Authentication JWT
    path("api/token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    # Apps
    path("api/core/", include("apps.core.urls")),
    path("api/manager/", include("apps.core.manager_urls")),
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
