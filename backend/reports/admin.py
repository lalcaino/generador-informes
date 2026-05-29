from django.contrib import admin
from .models import Report, ReportTemplate, DynamicReport

@admin.register(Report)
class ReportAdmin(admin.ModelAdmin):
    list_display = ('nombre_proyecto', 'responsable', 'estado', 'porcentaje', 'creado_en')
    list_filter = ('estado', 'creado_en')
    search_fields = ('nombre_proyecto', 'responsable', 'cliente')
    date_hierarchy = 'creado_en'

@admin.register(ReportTemplate)
class ReportTemplateAdmin(admin.ModelAdmin):
    list_display = ('name', 'is_active', 'created_by', 'created_at')
    list_filter = ('is_active',)

@admin.register(DynamicReport)
class DynamicReportAdmin(admin.ModelAdmin):
    list_display = ('template', 'user', 'created_at')
    list_filter = ('template',)