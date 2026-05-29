#!/usr/bin/env python3
"""Genera un PDF profesional de la Guía de Estudio de ReportManager."""

import io
import os
from datetime import datetime
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm, mm
from reportlab.lib.colors import HexColor, black, white
from reportlab.lib.utils import ImageReader

# ─── Tokens de color (contraste mejorado) ─────────────────
PRIMARY = HexColor('#2dd4bf')
PRIMARY_TEXT = HexColor('#57f1db')
DARK_BG = HexColor('#131313')
SURFACE = HexColor('#201f1f')
BODY_TEXT = HexColor('#ffffff')
BODY_TEXT_SECONDARY = HexColor('#cccccc')
OUTLINE_VARIANT = HexColor('#3c4a46')
ERROR = HexColor('#ffb4ab')
SECONDARY = HexColor('#adc6ff')
SECONDARY_CONTAINER = HexColor('#0566d9')
CODE_BG = HexColor('#0d0d1a')

WIDTH, HEIGHT = A4
MARGIN = 2 * cm
CONTENT_WIDTH = WIDTH - 2 * MARGIN
BODY_FONT_SIZE = 10
BODY_LEADING = 13
CODE_FONT_SIZE = 8
CODE_LEADING = 11
TABLE_FONT_SIZE = 8

# ─── PDF Generation ────────────────────────────────────────

def build_pdf():
    buf = io.BytesIO()
    doc = canvas.Canvas(buf, pagesize=A4)
    doc.setTitle('Guia de Estudio - ReportManager')
    y = [HEIGHT - MARGIN]  # mutable y-position
    page_num = [1]

    theme_color = PRIMARY

    def draw_header():
        doc.setFillColor(theme_color)
        doc.setFont('Helvetica-Bold', 26)
        doc.drawString(MARGIN, y[0], 'REPORT MANAGER')
        doc.setFillColor(HexColor('#888888'))
        doc.setFont('Helvetica', 8)
        doc.drawString(MARGIN, y[0] - 14, f'Guia de Estudio · {datetime.now().strftime("%d/%m/%Y")}')
        doc.setStrokeColor(theme_color)
        doc.setLineWidth(2)
        doc.line(MARGIN, y[0] - 22, WIDTH - MARGIN, y[0] - 22)
        y[0] -= 36

    def footer():
        doc.setFont('Helvetica', TABLE_FONT_SIZE)
        doc.setFillColor(HexColor('#666666'))
        doc.drawString(MARGIN, 1.2 * cm, f'Generado el {datetime.now().strftime("%d/%m/%Y %H:%M")}')
        doc.drawRightString(WIDTH - MARGIN, 1.2 * cm, f'Pagina {page_num[0]}')
        doc.setStrokeColor(OUTLINE_VARIANT)
        doc.setLineWidth(0.5)
        doc.line(MARGIN, 1.5 * cm, WIDTH - MARGIN, 1.5 * cm)

    def check_page(needed=3 * cm):
        if y[0] < needed:
            footer()
            doc.showPage()
            page_num[0] += 1
            y[0] = HEIGHT - MARGIN
            draw_header()

    def heading(text, level=1):
        nonlocal theme_color
        sizes = {1: 20, 2: 14, 3: 11}
        colors = {1: theme_color, 2: theme_color, 3: HexColor('#aaaaaa')}
        font_weights = {1: 'Helvetica-Bold', 2: 'Helvetica-Bold', 3: 'Helvetica-Bold'}
        spacing = {1: 30, 2: 20, 3: 14}
        check_page(spacing[level] + 10)
        y[0] -= 6
        doc.setFillColor(colors[level])
        doc.setFont(font_weights[level], sizes[level])
        doc.drawString(MARGIN, y[0], text)
        y[0] -= spacing[level]
        if level == 1:
            doc.setStrokeColor(theme_color)
            doc.setLineWidth(0.5)
            doc.line(MARGIN, y[0], min(WIDTH - MARGIN, MARGIN + doc.stringWidth(text, 'Helvetica-Bold', 20) + 10), y[0])
            y[0] -= 8

    def body(text, indent=0, bold=False):
        check_page()
        doc.setFillColor(BODY_TEXT)
        font_name = 'Helvetica-Bold' if bold else 'Helvetica'
        doc.setFont(font_name, 9)
        max_w = CONTENT_WIDTH - indent
        words = text.split()
        line = ''
        x = MARGIN + indent
        for w in words:
            test = (line + ' ' + w).strip()
            if doc.stringWidth(test, font_name, 9) > max_w:
                doc.drawString(x, y[0], line)
                y[0] -= 13
                check_page()
                line = w
            else:
                line = test
        if line:
            doc.drawString(x, y[0], line)
            y[0] -= 13

    def body_bold_prefix(prefix, rest):
        check_page()
        doc.setFillColor(BODY_TEXT)
        max_w = CONTENT_WIDTH
        doc.setFont('Helvetica-Bold', BODY_FONT_SIZE)
        doc.drawString(MARGIN, y[0], prefix)
        px = MARGIN + doc.stringWidth(prefix, 'Helvetica-Bold', BODY_FONT_SIZE) + 4
        doc.setFont('Helvetica', BODY_FONT_SIZE)
        words = rest.split()
        line = ''
        x = px
        for w in words:
            test = (line + ' ' + w).strip()
            if doc.stringWidth(test, 'Helvetica', BODY_FONT_SIZE) > (max_w - (px - MARGIN)):
                doc.drawString(x, y[0], line)
                y[0] -= 13
                check_page()
                x = MARGIN
                line = w
            else:
                line = test
        if line:
            doc.drawString(x, y[0], line)
            y[0] -= 13

    def bullet(text, indent=10):
        check_page()
        doc.setFillColor(theme_color)
        doc.setFont('Helvetica', BODY_FONT_SIZE)
        doc.drawString(MARGIN + indent - 6, y[0], '-')
        doc.setFillColor(BODY_TEXT)
        max_w = CONTENT_WIDTH - indent
        words = text.split()
        line = ''
        x = MARGIN + indent
        for w in words:
            test = (line + ' ' + w).strip()
            if doc.stringWidth(test, 'Helvetica', BODY_FONT_SIZE) > max_w:
                doc.drawString(x, y[0], line)
                y[0] -= 13
                check_page()
                line = w
            else:
                line = test
        if line:
            doc.drawString(x, y[0], line)
            y[0] -= 13

    def code_block(lines):
        check_page(4 * cm)
        y[0] -= 4
        bg_color = CODE_BG
        doc.setFillColor(bg_color)
        code_w = CONTENT_WIDTH + 8
        code_h = len(lines) * 13 + 10
        doc.roundRect(MARGIN - 4, y[0] - code_h + 4, code_w, code_h, 4, fill=1, stroke=0)
        doc.setFillColor(BODY_TEXT)
        doc.setFont('Courier', CODE_FONT_SIZE)
        for i, line in enumerate(lines):
            dy = y[0] - (i + 1) * 13
            if dy < 2 * cm:
                break
            doc.drawString(MARGIN + 4, dy, line)
        y[0] -= code_h + 4

    def table(headers, rows):
        check_page(len(rows) * 14 + 40)
        y[0] -= 4
        col_widths = [CONTENT_WIDTH // len(headers)] * len(headers)
        total_w = sum(col_widths)
        x_start = MARGIN + (CONTENT_WIDTH - total_w) // 2

        # Header
        doc.setFillColor(theme_color)
        doc.setFont('Helvetica-Bold', TABLE_FONT_SIZE)
        doc.setStrokeColor(OUTLINE_VARIANT)
        h_y = y[0]
        for j, h in enumerate(headers):
            cx = x_start + sum(col_widths[:j])
            doc.drawString(cx + 4, h_y, h)
        y[0] -= 16

        # Rows
        doc.setFont('Helvetica', TABLE_FONT_SIZE)
        doc.setFillColor(BODY_TEXT)
        for row in rows:
            check_page(22)
            ry = y[0]
            for j, cell in enumerate(row):
                cx = x_start + sum(col_widths[:j])
                doc.drawString(cx + 4, ry, str(cell)[:30])
            doc.setStrokeColor(OUTLINE_VARIANT)
            doc.setLineWidth(0.3)
            doc.line(x_start, y[0] - 2, x_start + total_w, y[0] - 2)
            y[0] -= 16
        y[0] -= 8

    def spacer(h=12):
        y[0] -= h

    def hr():
        check_page(10)
        doc.setStrokeColor(OUTLINE_VARIANT)
        doc.setLineWidth(0.5)
        doc.line(MARGIN, y[0], WIDTH - MARGIN, y[0])
        y[0] -= 14

    # ═══════════════════════════════════════════════════════════
    # PORTADA
    # ═══════════════════════════════════════════════════════════
    doc.setFillColor(DARK_BG)
    doc.rect(0, 0, WIDTH, HEIGHT, fill=1)

    # decorative top bar
    doc.setFillColor(theme_color)
    doc.rect(0, HEIGHT - 6, WIDTH, 6, fill=1)

    # title
    doc.setFillColor(BODY_TEXT)
    doc.setFont('Helvetica-Bold', 36)
    doc.drawCentredString(WIDTH / 2, HEIGHT - 9 * cm, 'REPORT MANAGER')
    doc.setFont('Helvetica', 18)
    doc.setFillColor(theme_color)
    doc.drawCentredString(WIDTH / 2, HEIGHT - 10.5 * cm, 'Guia de Estudio')
    doc.setStrokeColor(theme_color)
    doc.setLineWidth(1)
    doc.line(WIDTH / 2 - 4 * cm, HEIGHT - 11.5 * cm, WIDTH / 2 + 4 * cm, HEIGHT - 11.5 * cm)

    doc.setFont('Helvetica', 10)
    doc.setFillColor(BODY_TEXT_SECONDARY)
    doc.drawCentredString(WIDTH / 2, HEIGHT - 13 * cm, 'Arquitectura, Componentes y Flujos del Sistema')
    doc.drawCentredString(WIDTH / 2, HEIGHT - 13.8 * cm, 'Full-Stack: Django REST Framework + React + Tailwind CSS')

    doc.setFont('Helvetica', 8)
    doc.setFillColor(HexColor('#666666'))
    doc.drawCentredString(WIDTH / 2, HEIGHT - 16 * cm, f'Generado: {datetime.now().strftime("%d/%m/%Y")}')

    doc.showPage()
    page_num[0] += 1
    y[0] = HEIGHT - MARGIN
    draw_header()

    # ═══════════════════════════════════════════════════════════
    # INDICE
    # ═══════════════════════════════════════════════════════════
    heading('Indice', 2)
    toc_items = [
        '1. Arquitectura General',
        '2. Backend: Django REST Framework',
        '   2.1 Modelos de Datos',
        '   2.2 Serializers',
        '   2.3 Views y Permisos',
        '   2.4 URLs y Routing',
        '   2.5 Autenticacion Personalizada',
        '3. Generacion de PDF (ReportLab)',
        '   3.1 PDF Tradicional',
        '   3.2 PDF Dinamico con Imagenes',
        '4. Frontend: React + Vite',
        '   4.1 API Client (Axios)',
        '   4.2 Router y Guards',
        '   4.3 Componentes en Detalle',
        '5. Diseno y Estilos (Tailwind)',
        '6. Flujos de Trabajo Completo',
        '7. Patrones y Buenas Practicas',
        '8. Comandos Utiles',
    ]
    for item in toc_items:
        body(item)
    doc.showPage()
    page_num[0] += 1
    y[0] = HEIGHT - MARGIN
    draw_header()

    # ═══════════════════════════════════════════════════════════
    # SECCION 1: ARQUITECTURA
    # ═══════════════════════════════════════════════════════════
    heading('1. Arquitectura General')
    body('ReportManager es una aplicacion full-stack de gestion de reportes con dos subsistemas de informes:')
    spacer(4)
    bullet('Reportes Tradicionales — formulario fijo de 20 campos (proyecto, fechas, equipo, presupuesto, etc.)')
    bullet('Reportes Dinamicos — formularios generados a partir de plantillas JSON creadas por administradores')
    spacer(6)
    body('Stack tecnologico:')
    table(
        ['Capa', 'Tecnologia', 'Version'],
        [
            ['Backend', 'Django + DRF', '4.2+'],
            ['Auth', 'SimpleJWT', '5.3+'],
            ['PDF', 'ReportLab', '4.0+'],
            ['Frontend', 'React', '18'],
            ['Build', 'Vite', '5'],
            ['CSS', 'Tailwind CSS', '3'],
            ['HTTP', 'Axios', '1.6'],
            ['Routing', 'React Router', '6'],
            ['DB (dev)', 'SQLite3', '—'],
            ['DB (prod)', 'PostgreSQL', '—'],
        ]
    )
    spacer(6)
    body('Diagrama de flujo:')
    code_block([
        'Usuario -> Frontend React -> Axios (JWT) -> API Django REST -> SQLite/PostgreSQL',
        '                                              |',
        '                                        ReportLab -> PDF',
    ])

    # ═══════════════════════════════════════════════════════════
    # SECCION 2: BACKEND
    # ═══════════════════════════════════════════════════════════
    doc.showPage()
    page_num[0] += 1
    y[0] = HEIGHT - MARGIN
    draw_header()

    heading('2. Backend: Django REST Framework')

    heading('2.1 Modelos de Datos', 2)
    body('Tres modelos principales en reports/models.py:')

    heading('Report (Reporte Tradicional)', 3)
    body('Modelo con 20 campos fijos para crear informes estructurados de proyectos.', bold=True)
    spacer(2)
    code_block([
        'Report',
        '  user: FK -> User (nullable)      <- se asigna automaticamente',
        '  nombre_proyecto: CharField(200)  ',
        '  responsable: CharField(100)      ',
        '  equipo: TextField                <- "Juan, Maria, Pedro"',
        '  cliente: CharField(100)          ',
        '  fecha_inicio: DateField          ',
        '  fecha_fin: DateField             ',
        '  descripcion / objetivo_general   ',
        '  objetivos_esp: TextField         <- separados por ;',
        '  estado: CharField(20)            <- planificacion|en_curso|completado|en_pausa',
        '  porcentaje: IntegerField(0-100)  ',
        '  logros / pendientes / riesgos    ',
        '  mitigacion / conclusion          ',
        '  presupuesto: DecimalField(12,2)  ',
        '  presupuesto_usado: DecimalField  ',
        '  recursos_extra / comentarios     ',
        '  proximos_pasos: TextField        ',
        '  creado_en / actualizado_en       <- auto',
    ])
    spacer(4)
    body_bold_prefix('Patron clave: ', 'perform_create asigna user=self.request.user automaticamente. El __str__ retorna nombre_proyecto. Meta.ordering = -creado_en.')

    heading('ReportTemplate (Plantilla)', 3)
    code_block([
        'ReportTemplate',
        '  name: CharField(200)              ',
        '  description: TextField (blank)    ',
        '  fields: JSONField                 <- definicion de campos del formulario',
        '  is_active: BooleanField           <- solo activas visibles a usuarios',
        '  created_by: FK -> User (nullable) ',
        '  created_at / updated_at           ',
    ])
    spacer(4)
    body('Estructura del campo fields (JSON Array):', bold=True)
    code_block([
        '[',
        '  {',
        '    "key": "nombre_mascota",        // identificador interno',
        '    "label": "Nombre",               // etiqueta visible',
        '    "type": "text",                  // text|textarea|number|date|email|select|image',
        '    "required": true,',
        '    "order": 1,',
        '    "placeholder": "Escribe aqui",',
        '    "options": []                    // solo para type=select',
        '  }',
        ']',
    ])

    heading('DynamicReport (Respuesta)', 3)
    code_block([
        'DynamicReport',
        '  template: FK -> ReportTemplate    <- on_delete=CASCADE',
        '  user: FK -> User                  ',
        '  data: JSONField                   <- {"key": "value", ...}',
        '  created_at / updated_at           ',
    ])
    spacer(4)
    body('Ejemplo de data:', bold=True)
    code_block([
        '{',
        '  "nombre_mascota": "Firulais",',
        '  "especie": "Perro",',
        '  "foto": "data:image/png;base64,...",',
        '  "vacunas_al_dia": "Si"',
        '}',
    ])
    spacer(2)
    body_bold_prefix('Regla de borrado: ', 'CASCADE en la FK a Template. Si se borra la plantilla, se borran las respuestas. Para conservar datos, desactivar (is_active=False) en lugar de borrar.')

    # 2.2 Serializers
    doc.showPage()
    page_num[0] += 1
    y[0] = HEIGHT - MARGIN
    draw_header()

    heading('2.2 Serializers', 2)
    body('reports/serializers.py define 6 serializers:')
    spacer(4)
    code_block([
        'UserSerializer:               id, username, email, first_name, last_name, is_staff',
        'AdminReportSerializer:        todos + username (SerializerMethodField)',
        'RegisterSerializer:           username, email, password, password2, ...',
        'ReportSerializer:             todos (read_only: creado_en, actualizado_en, user)',
        'ReportTemplateSerializer:     todos (read_only: created_by, created_at, updated_at)',
        'DynamicReportSerializer:      todos + template_name (source) + username (source)',
    ])
    spacer(4)
    body_bold_prefix('SerializerMethodField: ', 'AdminReportSerializer.get_username() retorna obj.user.username si existe, o "-" si es null.')
    spacer(2)
    body_bold_prefix('Patron source: ', 'En DynamicReportSerializer, template_name = CharField(source="template.name") extrae el nombre de la plantilla relacionada sin metodo separado.')

    # 2.3 Views
    heading('2.3 Views y Permisos', 2)
    body('Jerarquia de permisos:', bold=True)
    spacer(2)
    code_block([
        'AllowAny',
        '  +-- RegisterView',
        '  +-- CustomTokenObtainPairView',
        '',
        'IsAuthenticated',
        '  +-- UserDetailView',
        '  +-- ReportViewSet (ModelViewSet)     <- filter(user=request.user)',
        '  +-- ActiveTemplateListView           <- filter(is_active=True)',
        '  +-- DynamicReportUserViewSet          <- filter(user=request.user)',
        '',
        'IsAuthenticated + IsStaffUser',
        '  +-- AdminReportViewSet (ReadOnly)     <- todos los reportes',
        '  +-- TemplateViewSet (ModelViewSet)    <- CRUD plantillas',
        '  +-- DynamicReportAdminViewSet (GET+DELETE)',
    ])
    spacer(6)
    body_bold_prefix('Custom action pdf: ', 'Cada ViewSet con @action(detail=True, methods=["get"]) agrega una ruta /{id}/pdf/. self.get_object() obtiene el reporte y llama a la funcion de generacion.')
    spacer(2)
    body_bold_prefix('http_method_names: ', 'DynamicReportAdminViewSet usa http_method_names = ["get", "delete", "head", "options"] — solo GET y DELETE, no PUT/PATCH porque admins no editan respuestas.')
    spacer(2)
    body_bold_prefix('IsStaffUser: ', 'Permiso simple: return request.user and request.user.is_staff.')

    # 2.4 URLs
    heading('2.4 URLs y Routing', 2)
    body('Dos routers separados: base (usuario) y admin_router (staff).')
    spacer(2)
    code_block([
        'router = DefaultRouter()',
        'router.register("reports", ReportViewSet)',
        'router.register("dynamic-reports", DynamicReportUserViewSet)',
        '',
        'admin_router = DefaultRouter()',
        'admin_router.register("reports", AdminReportViewSet)',
        'admin_router.register("templates", TemplateViewSet)',
        'admin_router.register("dynamic-reports", DynamicReportAdminViewSet)',
        '',
        'urlpatterns = [',
        '  path("", include(router.urls)),',
        '  path("admin/", include(admin_router.urls)),',
        '  path("auth/login/", ...),',
        '  path("auth/register/", ...),',
        '  path("auth/refresh/", ...),',
        '  path("auth/me/", ...),',
        '  path("templates/", ActiveTemplateListView),',
        ']',
    ])

    # 2.5 Auth
    heading('2.5 Autenticacion Personalizada', 2)
    body('CustomTokenObtainPairSerializer extiende SimpleJWT para aceptar username o email:')
    spacer(2)
    code_block([
        'def validate(self, attrs):',
        '    user = User.objects.filter(email=attrs.get("username")).first()',
        '    if user:',
        '        attrs["username"] = user.username',
        '    return super().validate(attrs)',
    ])
    spacer(2)
    body_bold_prefix('Flujo: ', 'Frontend POST a /api/auth/login/ con { username: "email@...", password: "..." } -> backend busca por email -> si encuentra, usa el username real -> si no, trata el input como username.')

    # ═══════════════════════════════════════════════════════════
    # SECCION 3: PDF
    # ═══════════════════════════════════════════════════════════
    doc.showPage()
    page_num[0] += 1
    y[0] = HEIGHT - MARGIN
    draw_header()

    heading('3. Generacion de PDF (ReportLab)')

    heading('3.1 PDF Tradicional', 2)
    body('generate_report_pdf() en views.py:')
    code_block([
        'buf = io.BytesIO()',
        'doc = canvas.Canvas(buf, pagesize=A4)',
        'doc.drawString(2*cm, y, report.nombre_proyecto)',
        '...',
        'if y < 3*cm:',
        '    doc.showPage()',
        '    y = height - 2*cm',
        'doc.save()',
        'return HttpResponse(buf, content_type="application/pdf")',
    ])
    spacer(4)
    body('Caracteristicas:')
    bullet('Canvas basico sobre buffer BytesIO')
    bullet('Renderiza titulo y lineas con doc.drawString()')
    bullet('Salto de pagina manual: if y < 3*cm, showPage(), reset y')
    bullet('Word-wrap: _wrap() divide texto en lineas segun stringWidth()')
    bullet('Limitacion: Sin colores, imagenes ni encabezados estilizados')

    heading('3.2 PDF Dinamico con Imagenes', 2)
    body('generate_dynamic_report_pdf() es la version profesional:')
    spacer(4)
    body('Componentes:', bold=True)
    bullet('draw_footer(): Fecha y numero de pagina en cada pagina')
    bullet('check_page(): Verifica espacio, cierra pagina, abre nueva, redibuja header')
    bullet('draw_header_area(): Titulo "REPORTE" con linea teal')
    bullet('draw_field(label, value, type): Label en mayusculas, valor, tipo image decodifica base64')
    spacer(4)
    body('Manejo de imagenes:', bold=True)
    code_block([
        'if field_type == "image" and value.startswith("data:image"):',
        '    img_data = base64.b64decode(value.split(",", 1)[1])',
        '    img = ImageReader(io.BytesIO(img_data))',
        '    iw, ih = img.getSize()',
        '    ratio = min(max_w / iw, max_h / ih, 1.0)',
        '    doc.drawImage(img, margin, y - dh, width=dw, height=dh)',
    ])
    spacer(2)
    bullet('Extrae base64 despues de la coma (elimina prefijo data:image/...)')
    bullet('Escala proporcionalmente, maximo 8cm de alto')
    bullet('Si hay error, muestra mensaje de texto como fallback')
    bullet('Paginacion automatica con footer en cada pagina')

    # ═══════════════════════════════════════════════════════════
    # SECCION 4: FRONTEND
    # ═══════════════════════════════════════════════════════════
    doc.showPage()
    page_num[0] += 1
    y[0] = HEIGHT - MARGIN
    draw_header()

    heading('4. Frontend: React + Vite')

    heading('4.1 API Client (Axios)', 2)
    body('Axios instance con interceptores en src/api.js:')
    spacer(4)
    body('Request interceptor:', bold=True)
    bullet('Adjunta Authorization: Bearer {access_token} de localStorage')
    spacer(4)
    body('Response interceptor (refresh automatico):', bold=True)
    bullet('Si response es 401 y no es retry -> marca _retry = true')
    bullet('Toma refresh_token de localStorage')
    bullet('POST a /api/auth/refresh/')
    bullet('Guarda nuevo access_token, reintenta request original')
    bullet('Si falla el refresh, limpia tokens y redirige a /login')
    spacer(4)
    body('Modulos de API exportados:', bold=True)
    code_block([
        'authAPI:           login, register, refresh, me',
        'reportsAPI:        list, get, create, update, delete, downloadPDF',
        'adminAPI:          list, get, downloadPDF',
        'templatesAPI:      listActive, adminList, adminGet/Create/Update/Delete',
        'dynamicReportsAPI: list, get, create, delete, downloadPDF,',
        '                    adminList, adminGet, adminDelete, adminDownloadPDF',
    ])
    spacer(2)
    body_bold_prefix('downloadBlob(blob, filename): ', 'Helper que crea URL.createObjectURL(), dispara el download, y limpia con revokeObjectURL().')

    heading('4.2 Router y Guards', 2)
    body('En App.jsx, AppContent() evalua autenticacion en cada render:')
    spacer(2)
    code_block([
        'function AppContent() {',
        '  useLocation();  // fuerza re-render',
        '  const isAuth = !!localStorage.getItem("access_token");',
        '  const isStaff = localStorage.getItem("is_staff") === "true";',
        '  return (',
        '    <Routes>',
        '      <Route path="/login" element={isAuth ? <Navigate to="/dashboard"/> : <Login/>} />',
        '      <Route path="/admin" element={isAuth && isStaff ? <AdminPanel/> : <Navigate/>} />',
        '      ...',
        '    </Routes>',
        '  );',
        '}',
    ])
    spacer(2)
    body('Tabla de rutas:', bold=True)
    table(
        ['Ruta', 'Componente', 'Acceso'],
        [
            ['/login', 'Login', 'Publico'],
            ['/dashboard', 'Dashboard', 'Autenticado'],
            ['/report/create', 'ReportForm', 'Autenticado'],
            ['/report/:id?type=dynamic', 'ReportDetail', 'Autenticado'],
            ['/admin', 'AdminPanel', 'Staff'],
            ['/admin/report/:id', 'ReportDetail (admin)', 'Staff'],
        ]
    )

    # 4.3 Componentes
    doc.showPage()
    page_num[0] += 1
    y[0] = HEIGHT - MARGIN
    draw_header()

    heading('4.3 Componentes en Detalle', 2)

    heading('Dashboard.jsx — Mis Informes', 3)
    body('Funcionalidades principales:', bold=True)
    spacer(2)
    body('fetchReports():', bold=True)
    bullet('Staff -> adminAPI.list() + dynamicReportsAPI.adminList() (ve todos)')
    bullet('Usuario -> reportsAPI.list() + dynamicReportsAPI.list() (ve solo suyos)')
    bullet('templatesAPI.listActive() para saber si mostrar boton "Nuevo Informe"')
    bullet('Cada llamada tiene .catch(() => ({ data: [] })) independiente')
    spacer(2)
    body('Fusion en allItems:', bold=True)
    code_block([
        'const allItems = [',
        '  ...reports.map(r => ({ ...r, _type: "traditional" })),',
        '  ...dynamicReports.map(r => ({ ...r, _type: "dynamic",',
        '      _templateName: r.template_name, _username: r.username })),',
        '].sort(...)',
    ])
    spacer(2)
    body('El discriminante _type permite renderizar diferentemente cada fila:', bold=True)
    bullet('Icono: description (tradicional) vs view_quilt (dinamico)')
    bullet('Badge tipo: "Tradicional" vs "Plantilla"')
    bullet('Estado: segun campo estado vs siempre "Completado"')
    bullet('Nombre: nombre_proyecto vs template_name')
    spacer(2)
    body('Otras caracteristicas:')
    bullet('Selector de orden: reciente, antiguo, A-Z, Z-A')
    bullet('Seleccion multiple con Set de strings "tipo-id"')
    bullet('4 tarjetas de estadisticas: Total, Enviados, Borradores, Plantillas')
    bullet('Sidebar desktop, menu avatar mobile, FAB flotante')

    spacer(6)
    heading('ReportForm.jsx — Crear Reporte', 3)
    body('Estados clave:', bold=True)
    spacer(2)
    code_block([
        'const [reportType, setReportType] = useState(null);',
        '  // null | "traditional" | {template object}',
        'const [currentStep, setCurrentStep] = useState(0);',
        '  // 0=seleccion, 1-3=tradicional, 1=dinamico',
        'const [dynamicData, setDynamicData] = useState({});',
        '  // datos del formulario dinamico key-value',
    ])
    spacer(2)
    body('Flujo:')
    bullet('Paso 0: Muestra plantillas activas como tarjetas')
    bullet('Si elige plantilla -> setCurrentStep(1), totalSteps=1, formulario directo')
    bullet('Si elige "tradicional" -> formulario 3 pasos con barra de progreso')
    spacer(2)
    body('renderDynamicField(field):', bold=True)
    body('Switch por field.type que renderiza el input apropiado:')
    bullet('text -> <input type="text">')
    bullet('textarea -> <textarea>')
    bullet('select -> <select> con options')
    bullet('date -> <input type="date">')
    bullet('number -> <input type="number">')
    bullet('email -> <input type="email">')
    bullet('image -> <input type="file"> + FileReader.readAsDataURL() + preview')
    spacer(2)
    body('Submit tradicional:', bold=True)
    bullet('Payload con defaults: equipo="Equipo principal", objetivo_general="No especificado", etc.')
    bullet('reportsAPI.create(payload) -> navigate("/dashboard")')
    spacer(2)
    body('Submit dinamico:', bold=True)
    bullet('dynamicReportsAPI.create({ template: reportType.id, data: dynamicData })')

    spacer(6)
    heading('ReportDetail.jsx — Vista Detalle', 3)
    body('Deteccion automatica del tipo de reporte:')
    spacer(2)
    code_block([
        'const query = new URLSearchParams(location.search);',
        'const admin = location.pathname.startsWith("/admin");',
        'const isDynamic = query.get("type") === "dynamic";',
    ])
    spacer(2)
    body('Renderizado condicional:')
    bullet('isDynamic=true: Itera Object.entries(report.data), renderiza pares key-value')
    bullet('Valores data:image -> <img src={value}>')
    bullet('isDynamic=false: Renderiza campos fijos de LABELS (20 campos)')
    bullet('Campos largos (descripcion, objetivos, etc.) ocupan 2 columnas')
    bullet('PDF download: endpoint segun admin y isDynamic')

    spacer(6)
    heading('AdminPanel.jsx — Panel de Administracion', 3)
    body('Tres tabs con estados independientes:')
    spacer(2)
    table(
        ['Tab', 'API', 'Funcionalidad'],
        [
            ['Reportes', 'adminAPI.list() + dyn.adminList()', 'Lista fusionada con filtros'],
            ['Plantillas', 'templatesAPI.admin*', 'CRUD + toggle activacion'],
            ['Respuestas', 'dynamicReportsAPI.adminList()', 'Lista simple de respuestas'],
        ]
    )
    spacer(2)
    body('CRUD de plantillas:')
    bullet('Modal con formulario de campos dinamicos')
    bullet('Cada campo: label, type, placeholder, required, reorder (up/down), options (select)')
    bullet('generateKey(label): convierte label a snake_case para generar la key')
    bullet('Toggle is_active sin recargar pagina')

    # ═══════════════════════════════════════════════════════════
    # SECCION 5: DISENO
    # ═══════════════════════════════════════════════════════════
    doc.showPage()
    page_num[0] += 1
    y[0] = HEIGHT - MARGIN
    draw_header()

    heading('5. Diseno y Estilos (Tailwind CSS)')
    body('Sistema Obsidian Flux (Stitch design system), modo oscuro nativo.')
    spacer(4)
    body('Colores principales:', bold=True)
    table(
        ['Token', 'Hex', 'Uso'],
        [
            ['primary', '#57f1db', 'Acentos, texto activo'],
            ['primary-container', '#2dd4bf', 'Botones, backgrounds'],
            ['secondary-container', '#0566d9', 'Backgrounds secundarios'],
            ['background', '#131313', 'Fondo principal'],
            ['surface-container', '#201f1f', 'Cards, headers'],
            ['on-surface', '#e5e2e1', 'Texto principal'],
            ['on-surface-variant', '#bacac5', 'Texto secundario'],
            ['error', '#ffb4ab', 'Errores'],
            ['outline-variant', '#3c4a46', 'Bordes'],
        ]
    )
    spacer(4)
    body('Tipografia:', bold=True)
    table(
        ['Rol', 'Fuente', 'Pesos'],
        [
            ['Headlines', 'Hanken Grotesk', '500, 600, 700'],
            ['Body', 'Hanken Grotesk', '400'],
            ['Labels', 'JetBrains Mono', '500'],
        ]
    )
    spacer(4)
    body('Responsive Design:', bold=True)
    bullet('Breakpoint md = 768px, mobile-first')
    bullet('Sidebar: hidden md:flex')
    bullet('Tablas: scroll horizontal + columnas hidden md:table-cell')
    bullet('FAB: md:hidden fixed bottom-6 right-6 (solo mobile)')
    bullet('Glass cards: background rgba(32,31,31,0.8) + backdrop-filter blur(20px)')

    # ═══════════════════════════════════════════════════════════
    # SECCION 6: FLUJOS
    # ═══════════════════════════════════════════════════════════
    doc.showPage()
    page_num[0] += 1
    y[0] = HEIGHT - MARGIN
    draw_header()

    heading('6. Flujos de Trabajo Completo')

    heading('6.1 Reporte Tradicional', 2)
    code_block([
        '1. Login -> POST /api/auth/login/ -> tokens -> localStorage',
        '2. Dashboard -> GET /api/reports/ + /api/dynamic-reports/',
        '3. Click "Nuevo Informe" -> /report/create',
        '4. Paso 0: ve plantillas activas (GET /api/templates/)',
        '5. Elige "tradicional" -> formulario 3 pasos',
        '6. Paso 3: "Generar PDF" -> POST /api/reports/',
        '7. Dashboard: nuevo reporte en la tabla',
        '8. Click fila -> /report/:id -> ReportDetail',
        '9. "Descargar PDF" -> GET /api/reports/{id}/pdf/ -> blob',
    ])

    spacer(6)
    heading('6.2 Reporte Dinamico (con plantilla)', 2)
    code_block([
        '1. Login -> Dashboard',
        '2. "Nuevo Informe" -> /report/create -> Paso 0: plantillas activas',
        '3. Elige "Informe Completo de Mascota"',
        '4. Llena campos: nombre, especie, sube foto (base64)',
        '5. "Enviar Reporte" -> POST /api/dynamic-reports/',
        '6. Dashboard: aparece con icono view_quilt, badge "Plantilla"',
        '7. Click -> /report/5?type=dynamic -> vista dinamica',
        '8. "Descargar PDF" -> GET /api/dynamic-reports/{id}/pdf/',
    ])

    spacer(6)
    heading('6.3 Admin Gestiona Plantillas', 2)
    code_block([
        '1. Admin login -> Dashboard',
        '2. Menu usuario -> "Panel Admin" -> /admin',
        '3. Tab "Plantillas" -> GET /api/admin/templates/',
        '4. "Nueva Plantilla" -> modal con campos dinamicos',
        '5. Agrega campos (label, type, required, options)',
        '6. Marca is_active=true -> "Crear Plantilla"',
        '7. POST /api/admin/templates/',
        '8. Tab "Reportes": ve todos los reportes del sistema',
        '9. Tab "Respuestas": ve todos los reportes dinamicos',
    ])

    # ═══════════════════════════════════════════════════════════
    # SECCION 7: PATRONES
    # ═══════════════════════════════════════════════════════════
    doc.showPage()
    page_num[0] += 1
    y[0] = HEIGHT - MARGIN
    draw_header()

    heading('7. Patrones y Buenas Practicas')

    heading('7.1 Discriminante _type', 2)
    body('Para fusionar dos tipos de datos en una sola tabla:')
    code_block([
        'const allItems = [',
        '  ...reports.map(r => ({ ...r, _type: "traditional" })),',
        '  ...dynamicReports.map(r => ({ ...r, _type: "dynamic" })),',
        '];',
        '// En el render:',
        '{item._type === "dynamic" ? <DynamicView/> : <TraditionalView/>}',
    ])

    spacer(6)
    heading('7.2 Catch por llamada individual', 2)
    body('Cada API call tiene su propio catch para que una falla no bloquee las demas:')
    code_block([
        'const [a, b] = await Promise.all([',
        '  api.list().catch(() => ({ data: [] })),',
        '  api.adminList().catch(() => ({ data: [] })),',
        ']);',
    ])

    spacer(6)
    heading('7.3 Set para seleccion multiple', 2)
    code_block([
        'const [selected, setSelected] = useState(new Set());',
        'const toggleSelect = (key) => {',
        '  setSelected(prev => {',
        '    const next = new Set(prev);',
        '    if (next.has(key)) next.delete(key); else next.add(key);',
        '    return next;',
        '  });',
        '};',
    ])
    body('Ventaja: operaciones O(1) para agregar/eliminar/verificar.')

    spacer(6)
    heading('7.4 Blob Download', 2)
    code_block([
        'function downloadBlob(blob, filename) {',
        '  const url = URL.createObjectURL(blob);',
        '  const a = document.createElement("a");',
        '  a.href = url;',
        '  a.download = filename;',
        '  a.click();',
        '  URL.revokeObjectURL(url);',
        '}',
    ])

    spacer(6)
    heading('7.5 Base64 para imagenes', 2)
    body('Las imagenes se almacenan como strings base64 con prefijo data:image/...:')
    bullet('Ventaja: No requiere multipart, se envia como JSON en un solo request')
    bullet('Desventaja: ~33% mas grande que binario, no ideal para archivos grandes')
    bullet('Uso tipico: Fotos de mascotas, firmas, capturas (< 5MB)')

    # ═══════════════════════════════════════════════════════════
    # SECCION 8: COMANDOS
    # ═══════════════════════════════════════════════════════════
    doc.showPage()
    page_num[0] += 1
    y[0] = HEIGHT - MARGIN
    draw_header()

    heading('8. Comandos Utiles')
    spacer(4)
    body('Backend:', bold=True)
    code_block([
        'python manage.py runserver                     # Iniciar servidor',
        'python manage.py makemigrations                 # Crear migraciones',
        'python manage.py migrate                        # Aplicar migraciones',
        'python manage.py createsuperuser                # Crear admin',
        'python manage.py seed_templates                 # Plantillas de ejemplo',
        'python manage.py shell                          # Consola interactiva',
        'pip install reportlab                           # ReportLab para PDF',
    ])
    spacer(6)
    body('Frontend:', bold=True)
    code_block([
        'npm run dev                                     # Servidor desarrollo',
        'npm run build                                   # Build produccion',
        'npm run preview                                 # Preview del build',
        'npx vite --port 5174 --host                     # Accesible desde red',
    ])
    spacer(6)
    body('API Tests (curl):', bold=True)
    code_block([
        '# Login',
        'curl -X POST http://localhost:8000/api/auth/login/ \\',
        '  -H "Content-Type: application/json" \\',
        '  -d \'{"username":"admin","password":"..."}\'',
        '',
        '# Obtener token y listar reportes',
        'TOKEN="...access_token..."',
        'curl http://localhost:8000/api/dynamic-reports/ \\',
        '  -H "Authorization: Bearer $TOKEN"',
        '',
        '# Descargar PDF dinamico',
        'curl -O -J http://localhost:8000/api/dynamic-reports/1/pdf/ \\',
        '  -H "Authorization: Bearer $TOKEN"',
    ])

    # ═══════════════════════════════════════════════════════════
    # Preguntas Frecuentes
    # ═══════════════════════════════════════════════════════════
    doc.showPage()
    page_num[0] += 1
    y[0] = HEIGHT - MARGIN
    draw_header()

    heading('Preguntas Frecuentes de Estudio')
    hr()

    body_bold_prefix('Q: Como se asegura que un usuario solo vea sus propios reportes?', '')
    body('A: Cada ViewSet para usuarios normales sobrescribe get_queryset() para filtrar por user=self.request.user.')
    spacer(6)

    body_bold_prefix('Q: Por que AdminReportViewSet es ReadOnlyModelViewSet?', '')
    body('A: Los admins pueden ver todos los reportes pero no modificarlos. Para los dinamicos, el admin puede eliminarlos (ModelViewSet con http_method_names limitados).')
    spacer(6)

    body_bold_prefix('Q: Como se maneja el refresco de tokens?', '')
    body('A: Interceptor de Axios: si una request responde 401, automaticamente intenta renovar el token con POST /api/auth/refresh/. Si falla, redirige a /login.')
    spacer(6)

    body_bold_prefix('Q: Por que las imagenes se guardan como base64?', '')
    body('A: Simplicidad — el formulario envia un solo JSON en lugar de multipart. El backend no necesita manejar almacenamiento de archivos. Adecuado para casos de uso tipicos.')
    spacer(6)

    body_bold_prefix('Q: Como se decide que plantillas mostrar a usuarios?', '')
    body('A: ActiveTemplateListView filtra is_active=True. El frontend llama a GET /api/templates/ para obtener solo las activas.')
    spacer(6)

    body_bold_prefix('Q: Que pasa si un admin borra una plantilla con respuestas?', '')
    body('A: Las respuestas se borran en cascada (on_delete=CASCADE). Para evitarlo, el admin debe desactivar la plantilla en lugar de borrarla.')
    spacer(6)

    body_bold_prefix('Q: Como se genera el PDF para un reporte dinamico?', '')
    body('A: generate_dynamic_report_pdf() itera sobre template.fields, y para cada campo renderiza su label y valor. Si el campo es tipo image, decodifica base64 y dibuja la imagen escalada.')
    spacer(6)

    body_bold_prefix('Q: Cual es la diferencia entre los dos sistemas de PDF?', '')
    body('A: El PDF tradicional (generate_report_pdf) es simple, sin colores ni imagenes. El PDF dinamico (generate_dynamic_report_pdf) es profesional: con encabezados teal, paginacion automatica, footer con numeros de pagina, y soporte de imagenes.')
    spacer(6)

    body_bold_prefix('Q: Que significa el discriminante _type en el frontend?', '')
    body('A: Es una propiedad agregada en el frontend (no viene del backend) para distinguir entre reportes tradicionales y dinamicos cuando se muestran en una tabla fusionada. Permite renderizar iconos, badges y acciones diferentes para cada tipo.')

    # ─── Final ──────────────────────────────────────────
    hr()
    y[0] -= 8
    doc.setFillColor(BODY_TEXT_SECONDARY)
    doc.setFont('Helvetica', 8)
    doc.drawCentredString(WIDTH / 2, y[0], '— Fin de la Guia de Estudio —')

    footer()
    doc.save()
    buf.seek(0)
    return buf


# ─── Main ────────────────────────────────────────────────
if __name__ == '__main__':
    output_dir = os.path.dirname(os.path.abspath(__file__))
    output_path = os.path.join(output_dir, 'STUDY_GUIDE.pdf')
    pdf_buf = build_pdf()
    with open(output_path, 'wb') as f:
        f.write(pdf_buf.read())
    print(f'PDF generado: {output_path}')
    print(f'Tamano: {os.path.getsize(output_path) / 1024:.1f} KB')
