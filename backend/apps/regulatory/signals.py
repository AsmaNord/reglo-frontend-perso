from django.db.models.signals import m2m_changed
from django.dispatch import receiver

from apps.core.models import Company

from .services import refresh_company_legal_text_matches


@receiver(m2m_changed, sender=Company.company_domains.through)
def company_domains_changed(sender, instance, action, **kwargs):
    if action in {"post_add", "post_remove", "post_clear"}:
        refresh_company_legal_text_matches(instance)
