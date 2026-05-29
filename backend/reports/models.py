from django.db import models
from django.conf import settings
from django.core.validators import MinValueValidator, MaxValueValidator

class Report(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='reports', null=True)
    ESTADO_CHOICES = [
        ('planificacion', 'Planificación'),
        ('en_curso', 'En curso'),
        ('completado', 'Completado'),
        ('en_pausa', 'En pausa'),
    ]

    nombre_proyecto = models.CharField(max_length=200)
    responsable = models.CharField(max_length=100)
    equipo = models.TextField(help_text="Nombres separados por coma")
    cliente = models.CharField(max_length=100)
    fecha_inicio = models.DateField()
    fecha_fin = models.DateField()
    descripcion = models.TextField()
    objetivo_general = models.TextField()
    objetivos_esp = models.TextField(help_text="Objetivos específicos separados por punto y coma")
    estado = models.CharField(max_length=20, choices=ESTADO_CHOICES)
    porcentaje = models.IntegerField(
        validators=[MinValueValidator(0), MaxValueValidator(100)],
        help_text="Porcentaje de avance (0-100)"
    )
    logros = models.TextField()
    pendientes = models.TextField()
    riesgos = models.TextField()
    mitigacion = models.TextField()
    presupuesto = models.DecimalField(max_digits=12, decimal_places=2)
    presupuesto_usado = models.DecimalField(max_digits=12, decimal_places=2)
    recursos_extra = models.TextField()
    conclusion = models.TextField()
    proximos_pasos = models.TextField(help_text="Próximos pasos separados por punto y coma")
    comentarios = models.TextField(blank=True)
    creado_en = models.DateTimeField(auto_now_add=True)
    actualizado_en = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.nombre_proyecto

    class Meta:
        ordering = ['-creado_en']


class ReportTemplate(models.Model):
    name = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    fields = models.JSONField(help_text="Lista de definiciones de campos: [{\"key\": \"...\", \"label\": \"...\", \"type\": \"text|date|textarea|number|select|email\", \"required\": true/false, \"order\": 1, \"options\": [\"a\",\"b\"]}]")
    is_active = models.BooleanField(default=False, help_text="Los usuarios pueden usar esta plantilla solo si está activa")
    created_by = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.name

    class Meta:
        ordering = ['-created_at']


class DynamicReport(models.Model):
    template = models.ForeignKey(ReportTemplate, on_delete=models.CASCADE, related_name='submissions')
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    data = models.JSONField(help_text="Datos del reporte como key-value según los fields del template")
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.template.name} - {self.user.username}"

    class Meta:
        ordering = ['-created_at']