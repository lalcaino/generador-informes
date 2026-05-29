from django.core.management.base import BaseCommand
from django.contrib.auth import get_user_model
from reports.models import ReportTemplate

User = get_user_model()

TEMPLATES = [
    {
        "name": "Informe Completo de Mascota",
        "description": "Registro detallado de una o varias mascotas con foto, datos básicos y observaciones veterinarias. Usá el campo \"Cantidad\" para agregar múltiples mascotas.",
        "fields": [
            {"key": "cantidad_mascotas", "label": "¿Cuántas mascotas querés registrar?", "type": "number", "required": True, "order": 1, "placeholder": "Ej: 2"},
            {"key": "mascotas", "label": "Mascota", "type": "repeat_group", "order": 2, "repeat_count_field": "cantidad_mascotas", "repeat_fields": [
                {"key": "nombre", "label": "Nombre", "type": "text", "required": True},
                {"key": "especie", "label": "Especie", "type": "select", "required": True, "options": ["Perro", "Gato", "Ave", "Roedor", "Otro"]},
                {"key": "raza", "label": "Raza", "type": "text", "required": False},
                {"key": "edad", "label": "Edad (años)", "type": "number", "required": True},
                {"key": "peso", "label": "Peso (kg)", "type": "number", "required": False},
                {"key": "sexo", "label": "Sexo", "type": "select", "required": True, "options": ["Macho", "Hembra"]},
                {"key": "foto", "label": "Foto", "type": "image", "required": False},
                {"key": "vacunas_al_dia", "label": "Vacunas al día", "type": "select", "required": True, "options": ["Sí", "No"]}
            ]},
            {"key": "fecha_revision", "label": "Fecha de revisión general", "type": "date", "required": True, "order": 3},
            {"key": "observaciones", "label": "Observaciones generales", "type": "textarea", "required": False, "order": 4},
        ],
    },
    {
        "name": "Mantenimiento de Antenas",
        "description": "Reporte técnico de inspección y mantenimiento de antenas de telecomunicaciones.",
        "fields": [
            {"key": "sitio", "label": "Nombre del sitio", "type": "text", "required": True, "order": 1},
            {"key": "ubicacion", "label": "Ubicación/Dirección", "type": "text", "required": True, "order": 2},
            {"key": "tipo_antena", "label": "Tipo de antena", "type": "select", "required": True, "order": 3, "options": ["Parabólica", "Yagi", "Dipolo", "Panel", "Omnidireccional"]},
            {"key": "altura", "label": "Altura de instalación (m)", "type": "number", "required": True, "order": 4},
            {"key": "fecha_instalacion", "label": "Fecha de instalación", "type": "date", "required": True, "order": 5},
            {"key": "estado_estructura", "label": "Estado de estructura", "type": "select", "required": True, "order": 6, "options": ["Excelente", "Bueno", "Regular", "Malo"]},
            {"key": "requiere_reparacion", "label": "Requiere reparación", "type": "select", "required": True, "order": 7, "options": ["Sí", "No"]},
            {"key": "foto_antena", "label": "Foto de la antena", "type": "image", "required": False, "order": 8},
            {"key": "observaciones", "label": "Observaciones técnicas", "type": "textarea", "required": False, "order": 9},
        ],
    },
    {
        "name": "Reporte de Funciones Semanal",
        "description": "Reporte semanal de actividades laborales con desglose por día, logros y objetivos.",
        "fields": [
            {"key": "empleado", "label": "Nombre del empleado", "type": "text", "required": True, "order": 1},
            {"key": "area", "label": "Área/Departamento", "type": "text", "required": True, "order": 2},
            {"key": "semana", "label": "Semana (ej: 20-26 Mayo)", "type": "text", "required": True, "order": 3},
            {"key": "lunes", "label": "Actividades del lunes", "type": "textarea", "required": True, "order": 4},
            {"key": "martes", "label": "Actividades del martes", "type": "textarea", "required": True, "order": 5},
            {"key": "miercoles", "label": "Actividades del miércoles", "type": "textarea", "required": True, "order": 6},
            {"key": "jueves", "label": "Actividades del jueves", "type": "textarea", "required": True, "order": 7},
            {"key": "viernes", "label": "Actividades del viernes", "type": "textarea", "required": True, "order": 8},
            {"key": "logros", "label": "Logros de la semana", "type": "textarea", "required": False, "order": 9},
            {"key": "dificultades", "label": "Dificultades encontradas", "type": "textarea", "required": False, "order": 10},
            {"key": "objetivos_proxima", "label": "Objetivos para la próxima semana", "type": "textarea", "required": False, "order": 11},
            {"key": "firma", "label": "Firma del empleado", "type": "image", "required": False, "order": 12},
        ],
    },
]


class Command(BaseCommand):
    help = 'Crea las plantillas de ejemplo (Mascota, Antenas, Reporte Semanal)'

    def handle(self, *args, **options):
        admin = User.objects.filter(is_superuser=True).first()
        if not admin:
            admin = User.objects.filter(is_staff=True).first()
        if not admin:
            self.stdout.write(self.style.ERROR('No se encontró un usuario admin/staff. Crea uno primero con `createsuperuser`.'))
            return

        created_count = 0
        for tpl in TEMPLATES:
            obj, created = ReportTemplate.objects.update_or_create(
                name=tpl["name"],
                defaults={
                    "description": tpl["description"],
                    "fields": tpl["fields"],
                    "is_active": True,
                    "created_by": admin,
                },
            )
            if created:
                created_count += 1
                self.stdout.write(self.style.SUCCESS(f'Creada: {obj.name}'))
            else:
                self.stdout.write(f'Actualizada: {obj.name}')

        self.stdout.write(self.style.SUCCESS(f'Hecho. {created_count} plantillas nuevas, {len(TEMPLATES) - created_count} actualizadas.'))
