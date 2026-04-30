from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import AlertViewSet, TaskViewSet, NotificationViewSet

router = DefaultRouter()
router.register(r"alerts", AlertViewSet, basename="alert")
router.register(r"tasks", TaskViewSet, basename="task")
router.register(r"notifications", NotificationViewSet, basename="notification")

urlpatterns = [
    path("", include(router.urls)),
]