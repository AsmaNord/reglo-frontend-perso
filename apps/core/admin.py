from django.contrib import admin
from .models import User, Company, Sector, Domain

admin.site.register(User)
admin.site.register(Company)
admin.site.register(Sector)
admin.site.register(Domain)
