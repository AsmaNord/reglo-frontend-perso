from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import AlertViewSet, TaskViewSet # Importe TaskViewSet ici

router = DefaultRouter()
router.register(r"alerts", AlertViewSet, basename="alert")
router.register(r"tasks", TaskViewSet, basename="task") # Nouvelle route propre

urlpatterns = [
    path("", include(router.urls)),
]