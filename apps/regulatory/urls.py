from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import SourceViewSet, DocumentViewSet

router = DefaultRouter()
router.register(r"sources", SourceViewSet)
router.register(r"documents", DocumentViewSet)

urlpatterns = [
    path("", include(router.urls)),
]
