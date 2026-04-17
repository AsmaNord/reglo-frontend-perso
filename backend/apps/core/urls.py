from django.urls import path
from .views import (
    CurrentUserView,
    SignupView,
    SectorListView,
    LoginView,
    PendingUsersListView,
    ApproveUserView,
)

urlpatterns = [
    path("me/", CurrentUserView.as_view(), name="current-user"),
    path("signup/", SignupView.as_view(), name="api-signup"),
    path("sectors/", SectorListView.as_view(), name="sector-list"),
    path("login/", LoginView.as_view(), name="token_obtain_pair"),
    path("pending-users/", PendingUsersListView.as_view(), name="pending-users"),
    path("approve-user/<int:user_id>/", ApproveUserView.as_view(), name="approve-user"),
]
