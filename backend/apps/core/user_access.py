from rest_framework_simplejwt.token_blacklist.models import (
    BlacklistedToken,
    OutstandingToken,
)


BLOCKED_LOGIN_MESSAGE = (
    "Votre compte a été bloqué. Contactez votre manager ou "
    "l'administration REGLO : reglo.org@gmail.com"
)


def user_status_label(user):
    if user.is_active and not user.is_pending:
        return "Actif"
    if user.is_pending:
        return "En attente"
    return "Bloqué"


def blacklist_user_tokens(user):
    for token in OutstandingToken.objects.filter(user=user):
        BlacklistedToken.objects.get_or_create(token=token)
