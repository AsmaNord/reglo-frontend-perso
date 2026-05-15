from django.urls import path
from .views import (
    AdminCompanyDetailView,
    AdminCompanyListCreateView,
    AdminDashboardView,
    AdminProfileView,
    AdminUserDetailView,
    AdminUserListView,
    CompanyDomainListView,
    CompanyVerificationReviewView,
    CurrentUserView,
    UserProfileUpdateView,
    DomainListView,
    SignupView,
    SectorListView,
    LoginView,
    PendingUsersListView,
    ApproveUserView,
    RejectUserView,
    PendingCompanyVerificationListView,
    SubscriptionActivationView,
    TeamInvitationListCreateView,
    InvitationAcceptByTokenView,
    InvitationAcceptView,
    TeamMemberAssignmentView,
    MyTeamListView,
    DeleteCollaboratorView,
    SetupPasswordView,
    PasswordResetRequestView,
    PasswordResetConfirmView,
)

urlpatterns = [
    # --- AUTHENTIFICATION & PROFIL ---
    path("me/", CurrentUserView.as_view(), name="current-user"),
    path("me/update/", UserProfileUpdateView.as_view(), name="update-profile"),
    path("signup/", SignupView.as_view(), name="api-signup"),
    path("login/", LoginView.as_view(), name="token_obtain_pair"),
    path("setup-password/", SetupPasswordView.as_view(), name="setup-password"),
    path(
        "password-reset/",
        PasswordResetRequestView.as_view(),
        name="password_reset_request",
    ),
    path(
        "password-reset-confirm/",
        PasswordResetConfirmView.as_view(),
        name="password_reset_confirm",
    ),
    # --- DONNÉES DE RÉFÉRENCE ---
    path("sectors/", SectorListView.as_view(), name="sector-list"),
    path("domains/", DomainListView.as_view(), name="domain-list"),
    path(
        "company-domains/", CompanyDomainListView.as_view(), name="company-domain-list"
    ),
    # --- ADMINISTRATION (BACK-OFFICE) ---
    path("admin/profile/", AdminProfileView.as_view(), name="admin-profile"),
    path("admin/dashboard/", AdminDashboardView.as_view(), name="admin-dashboard"),
    path("admin/users/", AdminUserListView.as_view(), name="admin-user-list"),
    path(
        "admin/users/<int:user_id>/",
        AdminUserDetailView.as_view(),
        name="admin-user-detail",
    ),
    path(
        "admin/companies/",
        AdminCompanyListCreateView.as_view(),
        name="admin-company-list",
    ),
    path(
        "admin/companies/<int:company_id>/",
        AdminCompanyDetailView.as_view(),
        name="admin-company-detail",
    ),
    path("pending-users/", PendingUsersListView.as_view(), name="pending-users"),
    path("approve-user/<int:user_id>/", ApproveUserView.as_view(), name="approve-user"),
    path("reject-user/<int:user_id>/", RejectUserView.as_view(), name="reject-user"),
    path(
        "companies/pending-verifications/",
        PendingCompanyVerificationListView.as_view(),
        name="pending-company-verifications",
    ),
    path(
        "companies/<int:company_id>/review-verification/",
        CompanyVerificationReviewView.as_view(),
        name="review-company-verification",
    ),
    path(
        "companies/<int:company_id>/activate-subscription/",
        SubscriptionActivationView.as_view(),
        name="activate-company-subscription",
    ),
    # --- GESTION D'ÉQUIPE (MOBILE & WEB) ---
    # On fait pointer les anciennes routes vers les nouvelles vues compatibles
    path(
        "invite-collaborator/",
        TeamInvitationListCreateView.as_view(),
        name="invite-collab",
    ),
    path("my-team/", MyTeamListView.as_view(), name="my-team-list"),
    path(
        "delete-collaborator/<int:user_id>/",
        DeleteCollaboratorView.as_view(),
        name="delete-collab",
    ),
    path(
        "update-role/<int:user_id>/",
        TeamMemberAssignmentView.as_view(),
        name="update-role",
    ),
    # Nouvelles routes pour la gestion fine des permissions
    path(
        "team/invitations/",
        TeamInvitationListCreateView.as_view(),
        name="team-invitations",
    ),
    path(
        "team/invitations/<int:invitation_id>/accept/",
        InvitationAcceptView.as_view(),
        name="accept-invitation",
    ),
    path(
        "team/invitations/accept/<str:token>/",
        InvitationAcceptByTokenView.as_view(),
        name="accept-invitation-token",
    ),
    path(
        "team/members/<int:user_id>/assignments/",
        TeamMemberAssignmentView.as_view(),
        name="team-member-assignments",
    ),
]
