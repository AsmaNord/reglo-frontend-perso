from django.contrib.auth.models import AbstractUser
from django.db import models


class Domain(models.Model):
    name = models.CharField(max_length=255, unique=True)
    description = models.TextField(blank=True)

    def __str__(self):
        return self.name


class Sector(models.Model):
    name = models.CharField(max_length=255, unique=True)
    description = models.TextField(blank=True)
    # On ajoute cette ligne pour lier les domaines réglementaires par défaut
    default_domains = models.ManyToManyField(Domain, related_name="sectors", blank=True)

    def __str__(self):
        return self.name


class Company(models.Model):
    name = models.CharField(max_length=255)
    sectors = models.ManyToManyField(Sector, related_name="companies")
    subscribed_domains = models.ManyToManyField(
        "Domain", related_name="subscribed_companies", blank=True
    )
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.name


class User(AbstractUser):
    email = models.EmailField(unique=True)
    company = models.ForeignKey(
        Company, on_delete=models.CASCADE, null=True, blank=True, related_name="users"
    )
    role = models.CharField(max_length=50, blank=True)

    def __str__(self):
        company_name = self.company.name if self.company else "No Company"
        return f"{self.username} ({company_name})"
