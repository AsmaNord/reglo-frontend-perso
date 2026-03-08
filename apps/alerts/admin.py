from django.contrib import admin
from .models import ClassificationRule, Alert, LLMGeneration, Task

admin.site.register(ClassificationRule)
admin.site.register(Alert)
admin.site.register(LLMGeneration)
admin.site.register(Task)
