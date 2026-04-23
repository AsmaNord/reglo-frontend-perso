from django.urls import path
from .views import (
    CompanyDomainListView,
    CompanyVerificationReviewView,
    CurrentUserView,
    DomainListView,
    SignupView,
    SectorListView,
    LoginView,
    PendingUsersListView,
    ApproveUserView,
    PendingCompanyVerificationListView,
    SubscriptionActivationView,
    TeamInvitationListCreateView,
    InvitationAcceptView,
    TeamMemberAssignmentView,
)

urlpatterns = [
    path("me/", CurrentUserView.as_view(), name="current-user"),
    path("signup/", SignupView.as_view(), name="api-signup"),
    path("sectors/", SectorListView.as_view(), name="sector-list"),
    path("domains/", DomainListView.as_view(), name="domain-list"),
    path("company-domains/", CompanyDomainListView.as_view(), name="company-domain-list"),
    path("login/", LoginView.as_view(), name="token_obtain_pair"),
    path("pending-users/", PendingUsersListView.as_view(), name="pending-users"),
    path("approve-user/<int:user_id>/", ApproveUserView.as_view(), name="approve-user"),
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
        "team/members/<int:user_id>/assignments/",
        TeamMemberAssignmentView.as_view(),
        name="team-member-assignments",
    ),
]
