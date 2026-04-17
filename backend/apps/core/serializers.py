from rest_framework import serializers
from .models import User, Company, Sector


class CompanySerializer(serializers.ModelSerializer):
    class Meta:
        model = Company
        fields = ["id", "name"]


class UserSerializer(serializers.ModelSerializer):
    company = CompanySerializer(read_only=True)

    class Meta:
        model = User
        fields = ["id", "username", "email", "company", "role"]


class SectorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Sector
        fields = ["id", "name"]


class SignupSerializer(serializers.Serializer):
    full_name = serializers.CharField(max_length=255)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True)
    company_name = serializers.CharField(max_length=255)
    # On reçoit la liste d'IDs de React
    sector_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True
    )

    def create(self, validated_data):
        # 1. Création de l'entreprise
        company = Company.objects.create(name=validated_data["company_name"])

        # 2. Liaison avec les secteurs (Boucle sur la liste)
        sector_ids = validated_data.get("sectors_ids", [])
        chosen_sectors = Sector.objects.filter(id__in=sector_ids)
        company.sectors.add(*chosen_sectors)  # On ajoute tous les secteurs d'un coup

        # 3. --- AUTOMATISATION DE LA VEILLE ---
        # On récupère tous les domaines par défaut liés à ces secteurs
        auto_domains = []
        for sector in chosen_sectors:
            # On récupère les domaines par défaut définis dans l'Admin pour ce secteur
            domains = sector.default_domains.all()
            auto_domains.extend(domains)

        # On ajoute ces domaines à l'entreprise (set() pour éviter les doublons)
        if auto_domains:
            company.subscribed_domains.add(*set(auto_domains))

        # 4. Création du Manager
        user = User.objects.create_user(
            username=validated_data["email"],  # email comme identifiant
            email=validated_data["email"],
            password=validated_data["password"],
            first_name=validated_data["full_name"],
            company=company,
            role="MANAGER",
            is_active=False,
        )
        return user
