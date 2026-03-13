from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import SourceViewSet, DocumentViewSet, DomainViewSet, SectionViewSet

router = DefaultRouter()
router.register(r"sources", SourceViewSet)
router.register(r"documents", DocumentViewSet)
router.register(r"domains", DomainViewSet)
router.register(r"sections", SectionViewSet)

urlpatterns = [
    path("", include(router.urls)),
]
