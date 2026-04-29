BUSINESS_COMPANY_DOMAINS = {
    "energy_utilities": {
        "label": "Energie et utilités",
        "description": "Energie, eau, gaz, électricité, réseaux et services essentiels.",
        "aliases": ["energie", "utilities", "eau", "reseaux"],
    },
    "oil_gas": {
        "label": "Hydrocarbures et gaz",
        "description": "Exploration, production, transport et distribution des hydrocarbures.",
        "aliases": ["hydrocarbures", "petrole", "gaz", "oil"],
    },
    "electricity": {
        "label": "Electricité",
        "description": "Production, transport, distribution et marché de l'électricité.",
        "aliases": ["electricite", "energie electrique", "reseau electrique"],
    },
    "industry_mines": {
        "label": "Industrie et mines",
        "description": "Industrie, production, PME industrielles et mines.",
        "aliases": ["industrie", "mines", "production industrielle"],
    },
    "industrial_regulation": {
        "label": "Réglementation industrielle",
        "description": "Normes, autorisations, conformité et contrôle des activités industrielles.",
        "aliases": ["normes industrielles", "controle industriel", "conformite industrielle"],
    },
    "finance_tax_audit": {
        "label": "Finance, fiscalité et audit",
        "description": "Finances, fiscalité, comptabilité publique, budget et contrôle.",
        "aliases": ["finance", "fiscalite", "budget", "audit"],
    },
    "banking": {
        "label": "Banque",
        "description": "Banques, établissements financiers, crédit et services de paiement.",
        "aliases": ["banque", "credit", "paiement", "services financiers"],
    },
    "insurance": {
        "label": "Assurance",
        "description": "Assurances, réassurance, intermédiaires et obligations assurantielles.",
        "aliases": ["assurance", "reassurance", "courtier"],
    },
    "taxation": {
        "label": "Fiscalité",
        "description": "Impôts, taxes, procédures fiscales et obligations déclaratives.",
        "aliases": ["impot", "taxe", "fiscalite", "declaration fiscale"],
    },
    "transport_logistics": {
        "label": "Transport et logistique",
        "description": "Transport terrestre, maritime, aérien et logistique.",
        "aliases": ["transport", "logistique", "portuaire"],
    },
    "construction_real_estate": {
        "label": "Construction et immobilier",
        "description": "Urbanisme, habitat, construction, aménagement du territoire et immobilier.",
        "aliases": ["construction", "urbanisme", "immobilier", "habitat"],
    },
    "agriculture_food_fisheries": {
        "label": "Agriculture, agroalimentaire et pêche",
        "description": "Agriculture, filières alimentaires, pêche, aquaculture et développement rural.",
        "aliases": ["agriculture", "agroalimentaire", "peche", "aquaculture"],
    },
    "trade_customs": {
        "label": "Commerce et douanes",
        "description": "Commerce intérieur, export, import, distribution et règles de marché.",
        "aliases": ["commerce", "douane", "import", "export"],
    },
    "healthcare_pharma": {
        "label": "Santé et pharmaceutique",
        "description": "Santé publique, établissements de santé, produits pharmaceutiques et population.",
        "aliases": ["sante", "hospitalier", "pharma", "medical"],
    },
    "telecom_digital": {
        "label": "Télécom et numérique",
        "description": "Télécommunications, numérique, plateformes, cybersécurité et données.",
        "aliases": ["telecom", "numerique", "digital", "cybersecurite", "donnees"],
    },
    "employment_hr": {
        "label": "Emploi et RH",
        "description": "Emploi, travail, formation professionnelle et gestion des ressources humaines.",
        "aliases": ["travail", "emploi", "rh", "formation professionnelle"],
    },
    "environment": {
        "label": "Environnement",
        "description": "Protection de l'environnement, déchets, risques, eau et durabilité.",
        "aliases": ["environnement", "dechets", "risques", "durabilite"],
    },
    "research_innovation": {
        "label": "Recherche et innovation",
        "description": "Recherche scientifique, innovation, technologie et enseignement supérieur.",
        "aliases": ["recherche", "innovation", "rd", "enseignement superieur"],
    },
}


BUSINESS_SECTOR_DEFAULTS = {
    "Energie et utilités": ["energy_utilities", "oil_gas", "electricity"],
    "Industrie et mines": ["industry_mines", "industrial_regulation"],
    "Finance, fiscalité et audit": ["finance_tax_audit", "banking", "insurance", "taxation"],
    "Transport et logistique": ["transport_logistics"],
    "Construction et immobilier": ["construction_real_estate"],
    "Agriculture et agroalimentaire": ["agriculture_food_fisheries"],
    "Commerce et douanes": ["trade_customs", "taxation"],
    "Santé et pharmaceutique": ["healthcare_pharma"],
    "Télécom et numérique": ["telecom_digital"],
    "Emploi et RH": ["employment_hr"],
    "Environnement": ["environment"],
    "Recherche et innovation": ["research_innovation"],
}

BUSINESS_SECTOR_DESCRIPTION = "Secteur métier REGLO utilisé pour l'onboarding entreprise."


def seed_business_company_domains(CompanyDomainModel=None):
    if CompanyDomainModel is None:
        from apps.core.models import CompanyDomain as CompanyDomainModel

    company_domains = {}
    for key, values in BUSINESS_COMPANY_DOMAINS.items():
        defaults = {
            "label": values["label"],
            "description": values["description"],
            "aliases": values["aliases"],
            "is_active": True,
        }
        company_domain = CompanyDomainModel.objects.filter(key=key).first()
        if company_domain is None:
            company_domain = CompanyDomainModel.objects.filter(
                label=values["label"]
            ).first()
        if company_domain is None:
            company_domain = CompanyDomainModel.objects.create(key=key, **defaults)
        else:
            company_domain.key = key
            for field, value in defaults.items():
                setattr(company_domain, field, value)
            company_domain.save(
                update_fields=["key", "label", "description", "aliases", "is_active"]
            )
        company_domains[key] = company_domain
    return company_domains


def seed_business_sectors(CompanyDomainModel=None, SectorModel=None):
    if CompanyDomainModel is None or SectorModel is None:
        from apps.core.models import CompanyDomain as RuntimeCompanyDomain
        from apps.core.models import Sector as RuntimeSector

        CompanyDomainModel = CompanyDomainModel or RuntimeCompanyDomain
        SectorModel = SectorModel or RuntimeSector

    company_domains = seed_business_company_domains(CompanyDomainModel)
    for sector_name, domain_keys in BUSINESS_SECTOR_DEFAULTS.items():
        sector, _ = SectorModel.objects.update_or_create(
            name=sector_name,
            defaults={"description": BUSINESS_SECTOR_DESCRIPTION},
        )
        sector.default_company_domains.set(
            [company_domains[key] for key in domain_keys]
        )


def business_company_domain_keys():
    return tuple(BUSINESS_COMPANY_DOMAINS.keys())


def business_sector_names():
    return tuple(BUSINESS_SECTOR_DEFAULTS.keys())


def business_company_domain_defaults(key):
    return BUSINESS_COMPANY_DOMAINS[key]


def business_sector_domain_keys(sector_name):
    return tuple(BUSINESS_SECTOR_DEFAULTS[sector_name])
