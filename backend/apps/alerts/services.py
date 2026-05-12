from apps.core.models import Company, User


def get_notification_recipients(company: Company, domain_ids):
    manager_ids = list(
        company.users.filter(role="MANAGER").values_list("id", flat=True)
    )
    collaborator_ids = list(
        company.users.filter(
            role__in=["COLLABORATOR", "ANALYSTE", "LECTEUR"],
            assigned_domains__id__in=domain_ids,
        )
        .distinct()
        .values_list("id", flat=True)
    )
    return User.objects.filter(id__in=manager_ids + collaborator_ids).distinct()
