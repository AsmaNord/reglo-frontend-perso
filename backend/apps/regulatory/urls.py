from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    DocumentViewSet,
    DomainViewSet,
    LegalTextRecordViewSet,
    SectionViewSet,
    SourceViewSet,
)
from . import views

router = DefaultRouter()
router.register(r"sources", SourceViewSet)
router.register(r"documents", DocumentViewSet)
router.register(r"domains", DomainViewSet)
router.register(r"sections", SectionViewSet)
router.register(r"document-versions", views.DocumentVersionViewSet)
router.register(r"legal-texts", LegalTextRecordViewSet)

urlpatterns = [
    path("", include(router.urls)),
]
