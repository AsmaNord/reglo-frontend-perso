import re
import unicodedata
from typing import Any


def normalize_official_label(value: str) -> str:
    if not value:
        return ""

    text = value.strip().upper()
    text = text.replace("’", "'").replace("`", "'").replace("´", "'")
    text = re.sub(r"\b([A-Z])\s+(?=[A-Z]\b)", r"\1", text)
    text = unicodedata.normalize("NFD", text)
    text = "".join(ch for ch in text if unicodedata.category(ch) != "Mn")
    text = re.sub(r"[^A-Z0-9'°º/\-(), ]+", " ", text)
    text = re.sub(r"\s+", " ", text)
    tokens = text.split()
    deduped: list[str] = []
    for token in tokens:
        if deduped and deduped[-1] == token:
            continue
        deduped.append(token)
    text = " ".join(deduped)

    return text


def _entry(
    key: str,
    label: str,
    aliases: list[str] | None = None,
    *,
    is_active: bool = True,
    kind: str | None = None,
    sector_key: str | None = None,
) -> dict[str, Any]:
    item: dict[str, Any] = {
        "key": key,
        "label": label,
        "aliases": aliases or [],
        "is_active": is_active,
    }
    if kind is not None:
        item["kind"] = kind
    if sector_key is not None:
        item["sector_key"] = sector_key
    return item


OFFICIAL_SECTORS = [
    _entry("affaires_etrangeres", "AFFAIRES ETRANGERES"),
    _entry("affaires_religieuses", "AFFAIRES RELIGIEUSES"),
    _entry("affaires_sociales", "AFFAIRES SOCIALES"),
    _entry("agriculture", "AGRICULTURE"),
    _entry("amenagement_du_territoire", "AMENAGEMENT DU TERRITOIRE"),
    _entry("chef_du_gouvernement", "CHEF DU GOUVERNEMENT"),
    _entry("commerce", "COMMERCE"),
    _entry("communication", "COMMUNICATION"),
    _entry("construction", "CONSTRUCTION"),
    _entry("culture", "CULTURE"),
    _entry("defense_nationale", "DEFENSE NATIONALE"),
    _entry("droits_de_l_homme", "DROITS DE L'HOMME"),
    _entry("economie", "ECONOMIE"),
    _entry(
        "education_et_enseignement_superieur", "EDUCATION ET ENSEIGNEMENT SUPERIEUR"
    ),
    _entry("energie", "ENERGIE"),
    _entry("environnement", "ENVIRONNEMENT"),
    _entry("equipement", "EQUIPEMENT"),
    _entry("finances", "FINANCES"),
    _entry("forets", "FORETS"),
    _entry("formation_professionnelle", "FORMATION PROFESSIONNELLE"),
    _entry("habitat", "HABITAT"),
    _entry("hydraulique_et_eaux", "HYDRAULIQUE ET EAUX"),
    _entry("industries", "INDUSTRIES"),
    _entry("information", "INFORMATION"),
    _entry("interieur_et_collectivites_locales", "INTERIEUR ET COLLECTIVITES LOCALES"),
    _entry("jeunesse_et_sport", "JEUNESSE ET SPORT"),
    _entry("justice", "JUSTICE"),
    _entry("mines", "MINES"),
    _entry("moudjahidine", "MOUDJAHIDINE"),
    _entry("parlement", "PARLEMENT"),
    _entry("peche", "PECHE"),
    _entry("planification", "PLANIFICATION"),
    _entry("postes_et_telecommunications", "POSTES ET TELECOMMUNICATIONS"),
    _entry("presidence_de_la_republique", "PRESIDENCE DE LA REPUBLIQUE"),
    _entry("prospective_et_statistique", "PROSPECTIVE ET STATISTIQUE"),
    _entry("recherche_scientifique", "RECHERCHE SCIENTIFIQUE"),
    _entry("reforme_administrative", "REFORME ADMINISTRATIVE"),
    _entry("sante", "SANTE"),
    _entry("services", "SERVICES"),
    _entry("solidarite", "SOLIDARITE"),
    _entry("surete_nationale", "SURETE NATIONALE"),
    _entry("tourisme_et_artisanat", "TOURISME ET ARTISANAT"),
    _entry("transport", "TRANSPORT"),
    _entry("travail", "TRAVAIL"),
    _entry("travaux_publics", "TRAVAUX PUBLICS"),
]

OFFICIAL_NATURES = [
    _entry("arrete", "Arrêté"),
    _entry("arrete_de_wali", "Arrêté de wali"),
    _entry("arrete_inter", "Arrêté inter"),
    _entry("avis", "Avis"),
    _entry("bareme", "Barême"),
    _entry("circulaire", "Circulaire"),
    _entry("circulaire_inter", "Circulaire inter"),
    _entry("convention", "Convention"),
    _entry("decision", "Décision"),
    _entry("decision_conjointe", "Décision conjointe"),
    _entry("decision_inter", "Décision inter"),
    _entry("decision_org_constit", "Décision Org. Constit"),
    _entry("declaration", "Déclaration"),
    _entry("decret", "Décret"),
    _entry("decret_executif", "Décret exécutif"),
    _entry("decret_legislatif", "Décret législatif"),
    _entry("decret_presidentiel", "Décret présidentiel"),
    _entry("deliberation", "Délibération"),
    _entry("deliberation_du_hce", "Délibération du HCE"),
    _entry("instruction", "Instruction"),
    _entry("instruction_inter", "Instruction inter"),
    _entry("loi", "Loi"),
    _entry("loi_organique", "Loi organique"),
    _entry("ordonnance", "Ordonnance"),
    _entry("proclamation", "Proclamation"),
    _entry("rapports", "Rapports"),
    _entry("reglement", "Règlement"),
    _entry("resolution", "Résolution"),
]

OFFICIAL_AUTHORITIES = [
    _entry(
        "presidence_republique",
        "PRESIDENCE DE LA REPUBLIQUE",
        kind="presidency",
        sector_key="presidence_de_la_republique",
        aliases=[
            "PRESIDENCE DE L'ETAT",
            "PRESIDENCE DE L'EXECUTIF PROVISOIRE",
            "PRESIDENT DU CONSEIL",
            "VICE PRESIDENCE DU CONSEIL",
        ],
    ),
    _entry(
        "premier_ministre",
        "PREMIER MINISTRE",
        kind="prime_ministry",
        sector_key="chef_du_gouvernement",
        aliases=[
            "CHEF DU GOUVERNEMENT",
            "MINISTERE/CHEF DU GOUVERNEMENT",
            "VICE PREMIER MINISTRE",
        ],
    ),
    _entry(
        "secretariat_general_gouvernement",
        "SECRETARIAT GENERAL DU GOUVERNEMENT",
        kind="secretariat",
        sector_key="chef_du_gouvernement",
        aliases=["SGG"],
    ),
    _entry(
        "assemblee_populaire_nationale",
        "ASSEMBLEE POPULAIRE NATIONALE",
        kind="parliament",
        sector_key="parlement",
        aliases=["APN"],
    ),
    _entry("parlement", "PARLEMENT", kind="parliament", sector_key="parlement"),
    _entry(
        "conseil_de_la_nation",
        "CONSEIL DE LA NATION",
        kind="parliament",
        sector_key="parlement",
    ),
    _entry(
        "cour_constitutionnelle",
        "COUR CONSTITUTIONNELLE",
        kind="court",
        sector_key="justice",
        aliases=[
            "CONSEIL CONSTITUTIONNEL",
            "CONS. CONSTITUTIONNEL",
            "COUR CONSTITUTION",
        ],
    ),
    _entry("cour_supreme", "COUR SUPREME", kind="court", sector_key="justice"),
    _entry("cour_des_comptes", "COUR DES COMPTES", kind="court", sector_key="finances"),
    _entry(
        "conseil_etat",
        "CONSEIL D'ETAT",
        kind="court",
        sector_key="justice",
        aliases=["CONS. ETAT"],
    ),
    _entry(
        "tribunal_des_conflits",
        "TRIBUNAL DES CONFLITS",
        kind="court",
        sector_key="justice",
    ),
    _entry(
        "haut_comite_etat",
        "HAUT COMITE D'ETAT",
        kind="other",
        sector_key="presidence_de_la_republique",
        aliases=["HCE"],
    ),
    _entry(
        "autorite_protection_donnees",
        "AUTORITE NATIONALE DE PROTECTION DES DONNEES A CARACTERE PERSONNEL",
        kind="authority",
        sector_key="droits_de_l_homme",
    ),
    _entry(
        "autorite_elections",
        "AUTORITE NATIONALE INDEPENDANTE DES ELECTIONS",
        kind="authority",
        sector_key="parlement",
    ),
    _entry(
        "haute_autorite_transparence",
        "HAUTE AUTORITE DE TRANSPARENCE, DE PREVENTION ET DE LUTTE CONTRE LA CORRUPTION",
        kind="authority",
        sector_key="justice",
    ),
    _entry(
        "haut_commissariat_amazighite",
        "HAUT COMMISSARIAT DE REHABILITATION DE L'AMAZIGHITE",
        kind="authority",
        sector_key="culture",
        aliases=["HAUT COMMISSARIAT A LA REHABILITATION DE L'AMAZIGHITE"],
    ),
    _entry(
        "haut_commissariat_numerisation",
        "HAUT COMMISSARIAT A LA NUMERISATION",
        kind="authority",
        sector_key="postes_et_telecommunications",
    ),
    _entry(
        "haute_commission_recours_investissement",
        "HAUTE COMMISSION DES RECOURS LIES A L'INVESTISSEMENT",
        kind="authority",
        sector_key="economie",
    ),
    _entry(
        "haute_instance_surveillance_elections",
        "HAUTE INSTANCE INDEPENDANTE DE SURVEILLANCE DES ELECTIONS",
        kind="authority",
        sector_key="parlement",
    ),
    _entry(
        "haut_conseil_islamique",
        "HAUT CONSEIL ISLAMIQUE",
        kind="council",
        sector_key="affaires_religieuses",
    ),
    _entry(
        "haut_conseil_langue_arabe",
        "HAUT CONSEIL DE LA LANGUE ARABE",
        kind="council",
        sector_key="culture",
    ),
    _entry(
        "haut_conseil_securite",
        "HAUT CONSEIL DE SECURITE",
        kind="council",
        sector_key="surete_nationale",
    ),
    _entry(
        "conseil_concurrence",
        "CONSEIL DE LA CONCURRENCE",
        kind="council",
        sector_key="commerce",
    ),
    _entry(
        "conseil_national_droits_homme",
        "CONSEIL NATIONAL DES DROITS DE L'HOMME",
        kind="council",
        sector_key="droits_de_l_homme",
        aliases=["CNDH"],
    ),
    _entry(
        "conseil_national_economique_social",
        "CONSEIL NATIONAL ECONOMIQUE ET SOCIAL",
        kind="council",
        sector_key="economie",
        aliases=["CNES"],
    ),
    _entry(
        "conseil_national_economique_social_environnemental",
        "CONSEIL NATIONAL ECONOMIQUE, SOCIAL ET ENVIRONNEMENTAL",
        kind="council",
        sector_key="economie",
        aliases=["CNESE"],
    ),
    _entry(
        "conseil_national_recherche_scientifique_technologies",
        "CONSEIL NATIONAL DE LA RECHERCHE SCIENTIFIQUE ET DES TECHNOLOGIES",
        kind="council",
        sector_key="recherche_scientifique",
    ),
    _entry(
        "conseil_superieur_education",
        "CONSEIL SUPERIEUR DE L'EDUCATION",
        kind="council",
        sector_key="education_et_enseignement_superieur",
    ),
    _entry(
        "conseil_superieur_information",
        "CONSEIL SUPERIEUR DE L'INFORMATION",
        kind="council",
        sector_key="information",
    ),
    _entry(
        "conseil_superieur_jeunesse",
        "CONSEIL SUPERIEUR DE LA JEUNESSE",
        kind="council",
        sector_key="jeunesse_et_sport",
    ),
    _entry(
        "conseil_superieur_langue_arabe",
        "CONSEIL SUPERIEUR DE LA LANGUE ARABE",
        kind="council",
        sector_key="culture",
    ),
    _entry(
        "conseil_superieur_magistrature",
        "CONSEIL SUPERIEUR DE LA MAGISTRATURE",
        kind="council",
        sector_key="justice",
    ),
    _entry(
        "conseil_national_transition",
        "CONSEIL NATIONAL DE TRANSITION",
        kind="council",
        sector_key="parlement",
        aliases=["CNT"],
    ),
    _entry(
        "commission_nationale_supervision_elections",
        "COMMISSION NATIONALE DE SUPERVISION DES ELECTIONS",
        kind="commission",
        sector_key="parlement",
    ),
    _entry(
        "commission_reforme_systeme_educatif",
        "COMMISSION NATIONALE DE LA REFORME DU SYSTEME EDUCATIF",
        kind="commission",
        sector_key="education_et_enseignement_superieur",
    ),
    _entry(
        "commission_prevention_lutte_cancer",
        "COMMISSION NATIONALE DE PREVENTION ET DE LUTTE CONTRE LE CANCER",
        kind="commission",
        sector_key="sante",
    ),
    _entry(
        "djamaa_el_djazair",
        "DJAMAA EL DJAZAIR",
        kind="other",
        sector_key="affaires_religieuses",
    ),
    _entry(
        "parti_front_liberation_nationale",
        "PARTI DU FRONT DE LIBERATION NATIONALE",
        kind="other",
        sector_key="parlement",
        aliases=["FLN"],
    ),
    _entry(
        "mediateur_republique",
        "MEDIATEUR DE LA REPUBLIQUE",
        kind="authority",
        sector_key="justice",
    ),
    _entry(
        "observatoire_corruption",
        "OBSERVATOIRE NATIONAL DE SURVEILLANCE ET DE PREVENTION DE LA CORRUPTION",
        kind="authority",
        sector_key="justice",
    ),
    _entry(
        "observatoire_societe_civile",
        "OBSERVATOIRE NATIONAL DE LA SOCIETE CIVILE",
        kind="authority",
        sector_key="services",
    ),
    _entry(
        "observatoire_droits_homme",
        "OBSERVATOIRE NATIONAL DES DROITS DE L'HOMME",
        kind="authority",
        sector_key="droits_de_l_homme",
        aliases=["ONDH"],
    ),
    _entry(
        "organe_corruption",
        "ORGANE NATIONAL DE PREVENTION ET DE LUTTE CONTRE LA CORRUPTION",
        kind="authority",
        sector_key="justice",
    ),
    _entry(
        "organe_enfance",
        "ORGANE NATIONAL DE LA PROTECTION ET DE LA PROMOTION DE L'ENFANCE",
        kind="authority",
        sector_key="affaires_sociales",
    ),
    _entry(
        "academie_langue_arabe",
        "ACADEMIE ALGERIENNE DE LA LANGUE ARABE",
        kind="academy",
        sector_key="culture",
    ),
    _entry(
        "academie_sciences_technologies",
        "ACADEMIE ALGERIENNE DES SCIENCES ET DES TECHNOLOGIES",
        kind="academy",
        sector_key="recherche_scientifique",
    ),
    _entry(
        "academie_langue_amazighe",
        "ACADEMIE ALGERIENNE DE LA LANGUE AMAZIGHE",
        kind="academy",
        sector_key="culture",
    ),
    _entry(
        "ministere_agriculture",
        "MINISTERE DE L'AGRICULTURE",
        kind="ministry",
        sector_key="agriculture",
        aliases=[
            "MINISTERE DE L'AGRICULTURE ET DE LA PECHE",
            "MINISTERE DE L'AGRICULTURE ET DU DEVELOPPEMENT RURAL",
            "MINISTERE DE L'AGRICULTURE, DU DEVELOPPEMENT RURAL ET DE LA PECHE",
            "MINISTERE DE L'AGRICULTURE ET DE LA REFORME AGRAIRE",
            "MINISTERE DE L'AGRICULTURE ET DE LA REVOLUTION AGRAIRE",
        ],
    ),
    _entry(
        "ministere_affaires_etrangeres",
        "MINISTERE DES AFFAIRES ETRANGERES",
        kind="ministry",
        sector_key="affaires_etrangeres",
        aliases=[
            "MINISTERE DES AFFAIRES ETRANGERES ET DE LA COMMUNAUTE NATIONALE A L'ETRANGER",
            "MINISTERE DES AFFAIRES ETRANGERES ET DE LA COOPERATION INTERNATIONALE",
            "MINISTERE DES AFFAIRES MAGHREBINES, DE L'UNION AFRICAINE ET DE LA LIGUE DES ETATS ARABES",
        ],
    ),
    _entry(
        "ministere_affaires_religieuses",
        "MINISTERE DES AFFAIRES RELIGIEUSES",
        kind="ministry",
        sector_key="affaires_religieuses",
        aliases=[
            "MINISTERE DES AFFAIRES RELIGIEUSES ET DES WAKFS",
            "MINISTERE DES HABOUS",
        ],
    ),
    _entry(
        "ministere_affaires_sociales",
        "MINISTERE DES AFFAIRES SOCIALES",
        kind="ministry",
        sector_key="affaires_sociales",
        aliases=[
            "MINISTERE DE L'ACTION SOCIALE ET DE LA SOLIDARITE NATIONALE",
            "MINISTERE DE LA SOLIDARITE NATIONALE",
            "MINISTERE DE LA SOLIDARITE NATIONALE ET DE LA FAMILLE",
            "MINISTERE DE LA SOLIDARITE NATIONALE, DE LA FAMILLE ET DE LA CONDITION DE LA FEMME",
            "MINISTERE DE LA PROTECTION SOCIALE",
        ],
    ),
    _entry(
        "ministere_amenagement_territoire",
        "MINISTERE DE L'AMENAGEMENT DU TERRITOIRE",
        kind="ministry",
        sector_key="amenagement_du_territoire",
        aliases=[
            "MINISTERE DE L'AMENAGEMENT DU TERRITOIRE, DE L'ENVIRONNEMENT ET DU TOURISME",
            "MINISTERE DE L'AMENAGEMENT DU TERRITOIRE, DE L'ENVIRONNEMENT ET DE LA VILLE",
            "MINISTERE DE L'AMENAGEMENT DU TERRITOIRE, DU TOURISME ET DE L'ARTISANAT",
        ],
    ),
    _entry(
        "ministere_commerce",
        "MINISTERE DU COMMERCE",
        kind="ministry",
        sector_key="commerce",
        aliases=[
            "MINISTERE DU COMMERCE EXTERIEUR ET DE LA PROMOTION DES EXPORTATIONS",
            "MINISTERE DU COMMERCE INTERIEUR ET DE LA REGULATION DU MARCHE NATIONAL",
            "MINISTERE DU COMMERCE ET DE LA PROMOTION DES EXPORTATIONS",
        ],
    ),
    _entry(
        "ministere_communication",
        "MINISTERE DE LA COMMUNICATION",
        kind="ministry",
        sector_key="communication",
        aliases=["MINISTERE DE LA COMMUNICATION ET DE LA CULTURE"],
    ),
    _entry(
        "ministere_culture",
        "MINISTERE DE LA CULTURE",
        kind="ministry",
        sector_key="culture",
        aliases=[
            "MINISTERE DE LA CULTURE ET DES ARTS",
            "MINISTERE DE LA CULTURE ET DE LA COMMUNICATION",
            "MINISTERE DE LA CULTURE ET DU TOURISME",
        ],
    ),
    _entry(
        "ministere_defense_nationale",
        "MINISTERE DE LA DEFENSE NATIONALE",
        kind="ministry",
        sector_key="defense_nationale",
    ),
    _entry(
        "ministere_droits_homme",
        "MINISTERE DES DROITS DE L'HOMME",
        kind="ministry",
        sector_key="droits_de_l_homme",
    ),
    _entry(
        "ministere_economie",
        "MINISTERE DE L'ECONOMIE",
        kind="ministry",
        sector_key="economie",
        aliases=[
            "MINISTERE DE L'ECONOMIE NATIONALE",
            "MINISTERE DE L'ECONOMIE DE LA CONNAISSANCE, DES START-UP ET DES MICRO-ENTREPRISES",
        ],
    ),
    _entry(
        "ministere_education_nationale",
        "MINISTERE DE L'EDUCATION NATIONALE",
        kind="ministry",
        sector_key="education_et_enseignement_superieur",
        aliases=[
            "MINISTERE DE L'EDUCATION",
            "MINISTERE DE L'EDUCATION ET DE LA FORMATION",
            "MINISTERE DE L'EDUCATION ET DE L'ENSEIGNEMENT FONDAMENTAL",
            "MINISTERE DE L'ENSEIGNEMENT PRIMAIRE ET SECONDAIRE",
        ],
    ),
    _entry(
        "ministere_enseignement_superieur_recherche",
        "MINISTERE DE L'ENSEIGNEMENT SUPERIEUR ET DE LA RECHERCHE SCIENTIFIQUE",
        kind="ministry",
        sector_key="education_et_enseignement_superieur",
        aliases=[
            "MINISTERE DE L'ENSEIGNEMENT SUPERIEUR",
            "MINISTERE DE L'ENSEIGNEMENT ET DE LA RECHERCHE SCIENTIFIQUE",
            "MINISTERE DE L'ENSEIGNEMENT ORIGINEL ET DES AFFAIRES RELIGIEUSES",
        ],
    ),
    _entry(
        "ministere_energie",
        "MINISTERE DE L'ENERGIE",
        kind="ministry",
        sector_key="energie",
        aliases=[
            "MINISTERE DE L'ENERGIE ET DES ENERGIES RENOUVELABLES",
            "MINISTERE DE L'ENERGIE ET DES INDUSTRIES PETROCHIMIQUES",
            "MINISTERE DE L'ENERGIE ET DES INDUSTRIES CHIMIQUES ET PETROCHIMIQUES",
        ],
    ),
    _entry(
        "ministere_energie_mines",
        "MINISTERE DE L'ENERGIE ET DES MINES",
        kind="ministry",
        sector_key="energie",
        aliases=["MINISTERE DE L'ENERGIE ET DES MINES ET DES ENERGIES RENOUVELABLES"],
    ),
    _entry(
        "ministere_environnement",
        "MINISTERE DE L'ENVIRONNEMENT",
        kind="ministry",
        sector_key="environnement",
        aliases=[
            "MINISTERE DE L'ENVIRONNEMENT ET DES ENERGIES RENOUVELABLES",
            "MINISTERE DE L'ENVIRONNEMENT ET DE LA QUALITE DE LA VIE",
        ],
    ),
    _entry(
        "ministere_equipement",
        "MINISTERE DE L'EQUIPEMENT",
        kind="ministry",
        sector_key="equipement",
        aliases=[
            "MINISTERE DE L'EQUIPEMENT ET DE L'AMENAGEMENT DU TERRITOIRE",
            "MINISTERE DE L'EQUIPEMENT ET DU LOGEMENT",
        ],
    ),
    _entry(
        "ministere_finances",
        "MINISTERE DES FINANCES",
        kind="ministry",
        sector_key="finances",
        aliases=["MINISTERE DES FINANCES ET DU PLAN"],
    ),
    _entry(
        "ministere_formation_professionnelle",
        "MINISTERE DE LA FORMATION PROFESSIONNELLE",
        kind="ministry",
        sector_key="formation_professionnelle",
        aliases=[
            "MINISTERE DE LA FORMATION PROFESSIONNELLE ET DE L'EMPLOI",
            "MINISTERE DE LA FORMATION ET DE L'ENSEIGNEMENT PROFESSIONNELS",
            "MINISTERE DE LA FORMATION PROFESSIONNELLE ET DU TRAVAIL",
        ],
    ),
    _entry(
        "ministere_habitat",
        "MINISTERE DE L'HABITAT",
        kind="ministry",
        sector_key="habitat",
        aliases=[
            "MINISTERE DE L'HABITAT ET DE L'URBANISME",
            "MINISTERE DE L'HABITAT ET DE LA CONSTRUCTION",
            "MINISTERE DE L'HABITAT ET DE LA RECONSTRUCTION",
            "MINISTERE DE L'HABITAT, DE L'URBANISME ET DE LA VILLE",
            "MINISTERE DE L'HABITAT, DE L'URBANISME, DE LA VILLE ET DE L'AMENAGEMENT DU TERRITOIRE",
        ],
    ),
    _entry(
        "ministere_hydraulique",
        "MINISTERE DE L'HYDRAULIQUE",
        kind="ministry",
        sector_key="hydraulique_et_eaux",
        aliases=[
            "MINISTERE DE L'HYDRAULIQUE, DE L'ENVIRONNEMENT ET DES FORETS",
            "MINISTERE DE L'HYDRAULIQUE ET DES FORETS",
            "MINISTERE DE L'HYDRAULIQUE, DES FORETS ET DE LA PECHE",
            "MINISTERE DE L'HYDRAULIQUE, DE LA MISE EN VALEUR DES TERRES ET DE LA PROTECTION DE L'ENVIRONNEMENT",
            "MINISTERE DES RESSOURCES EN EAU",
            "MINISTERE DES RESSOURCES EN EAU ET DE L'ENVIRONNEMENT",
            "MINISTERE DES RESSOURCES EN EAU ET DE LA SECURITE HYDRIQUE",
        ],
    ),
    _entry(
        "ministere_industrie",
        "MINISTERE DE L'INDUSTRIE",
        kind="ministry",
        sector_key="industries",
        aliases=[
            "MINISTERE DE L'INDUSTRIE ET DE LA PROMOTION DES INVESTISSEMENTS",
            "MINISTERE DE L'INDUSTRIE, DE LA PETITE ET MOYENNE ENTREPRISE ET DE LA PROMOTION DE L'INVESTISSEMENT",
            "MINISTERE DE L'INDUSTRIE ET DE LA RESTRUCTURATION",
            "MINISTERE DES INDUSTRIES LEGERES",
            "MINISTERE DE L'INDUSTRIE LOURDE",
            "MINISTERE DE L'INDUSTRIE ET DE L'ENERGIE",
        ],
    ),
    _entry(
        "ministere_industrie_pharmaceutique",
        "MINISTERE DE L'INDUSTRIE PHARMACEUTIQUE",
        kind="ministry",
        sector_key="industries",
        aliases=["MINISTERE DE L'INDUSTRIE ET DE LA PRODUCTION PHARMACEUTIQUE"],
    ),
    _entry(
        "ministere_information",
        "MINISTERE DE L'INFORMATION",
        kind="ministry",
        sector_key="information",
        aliases=["MINISTERE DE L'INFORMATION ET DE LA CULTURE"],
    ),
    _entry(
        "ministere_interieur",
        "MINISTERE DE L'INTERIEUR",
        kind="ministry",
        sector_key="interieur_et_collectivites_locales",
        aliases=[
            "MINISTERE DE L'INTERIEUR ET DES COLLECTIVITES LOCALES",
            "MINISTERE DE L'INTERIEUR, DES COLLECTIVITES LOCALES ET DE L'AMENAGEMENT DU TERRITOIRE",
            "MINISTERE DE L'INTERIEUR, DES COLLECTIVITES LOCALES ET DE L'ENVIRONNEMENT",
            "MINISTERE DE L'INTERIEUR, DES COLLECTIVITES LOCALES ET DES TRANSPORTS",
            "MINISTERE DE L'INTERIEUR ET DE L'ENVIRONNEMENT",
        ],
    ),
    _entry(
        "ministere_jeunesse_sports",
        "MINISTERE DE LA JEUNESSE ET DES SPORTS",
        kind="ministry",
        sector_key="jeunesse_et_sport",
        aliases=["MINISTERE DE LA JEUNESSE, DES SPORTS ET DU TOURISME"],
    ),
    _entry(
        "ministere_justice",
        "MINISTERE DE LA JUSTICE",
        kind="ministry",
        sector_key="justice",
    ),
    _entry(
        "ministere_mines",
        "MINISTERE DES MINES",
        kind="ministry",
        sector_key="mines",
        aliases=["MINISTERE DES MINES ET DE L'INDUSTRIE"],
    ),
    _entry(
        "ministere_moudjahidine",
        "MINISTERE DES MOUDJAHIDINE",
        kind="ministry",
        sector_key="moudjahidine",
        aliases=[
            "MINISTERE DES MOUDJAHIDINE ET DES AYANTS DROIT",
            "MINISTERE DES ANCIENS MOUDJAHIDINES",
            "MINISTERE DES ANCIENS MOUDJAHIDINES ET DES VICTIMES DE LA GUERRE",
        ],
    ),
    _entry(
        "ministere_numerisation_statistiques",
        "MINISTERE DE LA NUMERISATION ET DES STATISTIQUES",
        kind="ministry",
        sector_key="prospective_et_statistique",
    ),
    _entry(
        "ministere_orientation_nationale",
        "MINISTERE DE L'ORIENTATION NATIONALE",
        kind="ministry",
        sector_key="services",
    ),
    _entry(
        "ministere_pme",
        "MINISTERE DE LA PETITE ET MOYENNE ENTREPRISE",
        kind="ministry",
        sector_key="industries",
        aliases=["MINISTERE DE LA PETITE ET MOYENNE ENTREPRISE ET DE L'ARTISANAT"],
    ),
    _entry(
        "ministere_postes_telecommunications",
        "MINISTERE DES POSTES ET TELECOMMUNICATIONS",
        kind="ministry",
        sector_key="postes_et_telecommunications",
        aliases=[
            "MINISTERE DES POSTES, TELEGRAPHE ET TELEPHONE",
            "MINISTERE DES POSTES ET TELECOMMUNICATIONS, DES TECHNOLOGIES ET DU NUMERIQUE",
            "MINISTERE DE LA POSTE ET DES TECHNOLOGIES DE L'INFORMATION ET DE LA COMMUNICATION",
            "MINISTERE DE LA POSTE, DES TELECOMMUNICATIONS, DES TECHNOLOGIES ET DU NUMERIQUE",
        ],
    ),
    _entry(
        "ministere_peche",
        "MINISTERE DE LA PECHE ET DES PRODUCTIONS HALIEUTIQUES",
        kind="ministry",
        sector_key="peche",
        aliases=["MINISTERE DE LA PECHE ET DES RESSOURCES HALIEUTIQUES"],
    ),
    _entry(
        "ministere_planification",
        "MINISTERE DE LA PLANIFICATION",
        kind="ministry",
        sector_key="planification",
        aliases=["MINISTERE DE LA PLANIFICATION ET DE L'AMENAGEMENT DU TERRITOIRE"],
    ),
    _entry(
        "ministere_prospective_statistiques",
        "MINISTERE DE LA PROSPECTIVE ET DES STATISTIQUES",
        kind="ministry",
        sector_key="prospective_et_statistique",
    ),
    _entry(
        "ministere_reconstruction",
        "MINISTERE DE LA RECONSTRUCTION, DES TRAVAUX PUBLICS ET DES TRANSPORTS",
        kind="ministry",
        sector_key="travaux_publics",
        aliases=["MINISTERE DE LA RECONSTRUCTION ET DE L'HABITAT"],
    ),
    _entry(
        "ministere_reforme_administrative",
        "MINISTERE DE LA REFORME ADMINISTRATIVE ET DE LA FONCTION PUBLIQUE",
        kind="ministry",
        sector_key="reforme_administrative",
        aliases=["MINISTERE DE LA RESTRUCTURATION INDUSTRIELLE ET DE LA PARTICIPATION"],
    ),
    _entry(
        "ministere_sante",
        "MINISTERE DE LA SANTE",
        kind="ministry",
        sector_key="sante",
        aliases=[
            "MINISTERE DE LA SANTE PUBLIQUE",
            "MINISTERE DE LA SANTE PUBLIQUE ET DE LA POPULATION",
            "MINISTERE DE LA SANTE ET DE LA POPULATION",
            "MINISTERE DE LA SANTE, DE LA POPULATION ET DE LA REFORME HOSPITALIERE",
            "MINISTERE DE LA SANTE PUBLIQUE, DES ANCIENS MOUDJAHIDINES ET DES AFFAIRES SOCIALES",
        ],
    ),
    _entry(
        "ministere_tourisme",
        "MINISTERE DU TOURISME",
        kind="ministry",
        sector_key="tourisme_et_artisanat",
        aliases=[
            "MINISTERE DU TOURISME ET DE L'ARTISANAT",
            "MINISTERE DU TOURISME, DE L'ARTISANAT ET DU TRAVAIL FAMILIAL",
        ],
    ),
    _entry(
        "ministere_transports",
        "MINISTERE DES TRANSPORTS",
        kind="ministry",
        sector_key="transport",
        aliases=[
            "MINISTERE DES TRANSPORTS ET DE LA PECHE",
            "MINISTERE DES TRANSPORTS ET DES TELECOMMUNICATIONS",
        ],
    ),
    _entry(
        "ministere_travail",
        "MINISTERE DU TRAVAIL",
        kind="ministry",
        sector_key="travail",
        aliases=[
            "MINISTERE DU TRAVAIL ET DES AFFAIRES SOCIALES",
            "MINISTERE DU TRAVAIL, DE L'EMPLOI ET DE LA SECURITE SOCIALE",
        ],
    ),
    _entry(
        "ministere_delegue",
        "MINISTRE DELEGUE",
        kind="delegated_ministry",
        sector_key="services",
        aliases=[
            "MINISTERE DELEGUE",
            "MINISTRE DELEGUE AUPRES DU MINISTRE",
            "MINISTRE DELEGUE AUPRES DU PREMIER MINISTRE",
            "MINISTERE DELEGUE/M",
            "MINISTRE DELEG/MINISTRE",
        ],
    ),
    _entry(
        "secretariat_etat",
        "SECRETARIAT D'ETAT",
        kind="secretariat",
        sector_key="services",
        aliases=["SOUS SECRETARIAT D'ETAT"],
    ),
    _entry("sans_ministeres", "SANS MINISTERES", kind="other", sector_key="services"),
]


def _build_lookup(entries: list[dict[str, Any]]) -> dict[str, list[dict[str, Any]]]:
    lookup: dict[str, list[dict[str, Any]]] = {}

    for entry in entries:
        labels = [entry["label"], *entry["aliases"]]
        for raw_label in labels:
            normalized = normalize_official_label(raw_label)
            lookup.setdefault(normalized, []).append(entry)

    return lookup


OFFICIAL_SECTOR_LOOKUP = _build_lookup(OFFICIAL_SECTORS)
OFFICIAL_NATURE_LOOKUP = _build_lookup(OFFICIAL_NATURES)
OFFICIAL_AUTHORITY_LOOKUP = _build_lookup(OFFICIAL_AUTHORITIES)


def _best_match(
    raw_label: str, lookup: dict[str, list[dict[str, Any]]]
) -> dict[str, Any] | None:
    normalized = normalize_official_label(raw_label)
    if not normalized:
        return None

    exact = lookup.get(normalized)
    if exact:
        return exact[0]

    candidates: list[tuple[int, dict[str, Any]]] = []
    for candidate_label, entries in lookup.items():
        reverse_match_allowed = len(normalized) >= 10 and len(normalized.split()) >= 2
        if candidate_label in normalized or (
            reverse_match_allowed and normalized in candidate_label
        ):
            for entry in entries:
                candidates.append((len(candidate_label), entry))

    if not candidates:
        return None

    candidates.sort(key=lambda item: item[0], reverse=True)
    return candidates[0][1]


def find_official_sector(raw_label: str) -> dict[str, Any] | None:
    return _best_match(raw_label, OFFICIAL_SECTOR_LOOKUP)


def find_official_nature(raw_label: str) -> dict[str, Any] | None:
    return _best_match(raw_label, OFFICIAL_NATURE_LOOKUP)


def find_official_authority(raw_label: str) -> dict[str, Any] | None:
    return _best_match(raw_label, OFFICIAL_AUTHORITY_LOOKUP)


def _ministry_text_variants(label: str) -> list[str]:
    normalized = normalize_official_label(label)
    variants = {normalized}

    variants.add(normalized.replace("MINISTERE", "MINISTRE"))

    return [variant for variant in variants if variant]


def find_ministry_mentioned_in_text(raw_text: str) -> dict[str, Any] | None:
    normalized = normalize_official_label(raw_text)
    if not normalized:
        return None

    candidates: list[tuple[int, dict[str, Any]]] = []

    for entry in OFFICIAL_AUTHORITIES:
        if entry.get("kind") != "ministry":
            continue

        labels = [entry["label"], *entry["aliases"]]
        for raw_label in labels:
            for variant in _ministry_text_variants(raw_label):
                if variant in normalized:
                    candidates.append((len(variant), entry))

    if not candidates:
        return None

    candidates.sort(key=lambda item: item[0], reverse=True)
    return candidates[0][1]


def infer_sector_from_authority_label(raw_label: str) -> dict[str, Any] | None:
    authority = find_official_authority(raw_label)
    if not authority:
        return None

    sector_key = authority.get("sector_key")
    if not sector_key:
        return None

    for sector in OFFICIAL_SECTORS:
        if sector["key"] == sector_key:
            return sector

    return None


__all__ = [
    "OFFICIAL_SECTORS",
    "OFFICIAL_NATURES",
    "OFFICIAL_AUTHORITIES",
    "OFFICIAL_SECTOR_LOOKUP",
    "OFFICIAL_NATURE_LOOKUP",
    "OFFICIAL_AUTHORITY_LOOKUP",
    "normalize_official_label",
    "find_official_sector",
    "find_official_nature",
    "find_official_authority",
    "find_ministry_mentioned_in_text",
    "infer_sector_from_authority_label",
]
