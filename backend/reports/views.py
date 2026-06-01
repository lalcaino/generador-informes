from rest_framework import viewsets, permissions, generics, status
from rest_framework.response import Response
from rest_framework.permissions import AllowAny
from rest_framework.decorators import action
from rest_framework_simplejwt.views import TokenObtainPairView
from django.contrib.auth.models import User
from django.http import HttpResponse
from .models import Report, ReportTemplate, DynamicReport
from .serializers import ReportSerializer, AdminReportSerializer, RegisterSerializer, UserSerializer, ReportTemplateSerializer, DynamicReportSerializer
from .auth_serializers import CustomTokenObtainPairSerializer
import io
import base64
from datetime import datetime
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.platypus import Paragraph, Frame, PageTemplate, BaseDocTemplate, PageBreak
from reportlab.lib.colors import HexColor
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_RIGHT

class CustomTokenObtainPairView(TokenObtainPairView):
    serializer_class = CustomTokenObtainPairSerializer
    permission_classes = (AllowAny,)

class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = (AllowAny,)
    serializer_class = RegisterSerializer

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response({
            "user": UserSerializer(user, context=self.get_serializer_context()).data,
            "message": "User created successfully"
        }, status=status.HTTP_201_CREATED)

class UserDetailView(generics.RetrieveAPIView):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_object(self):
        return self.request.user

class IsStaffUser(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user and request.user.is_staff

class ReportViewSet(viewsets.ModelViewSet):
    serializer_class = ReportSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self):
        return Report.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=['get'])
    def pdf(self, request, pk=None):
        report = self.get_object()
        return generate_report_pdf(report)

class AdminReportViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Report.objects.all()
    serializer_class = AdminReportSerializer
    permission_classes = (permissions.IsAuthenticated, IsStaffUser)

    @action(detail=True, methods=['get'])
    def pdf(self, request, pk=None):
        report = self.get_object()
        return generate_report_pdf(report)


class TemplateViewSet(viewsets.ModelViewSet):
    queryset = ReportTemplate.objects.all()
    serializer_class = ReportTemplateSerializer
    permission_classes = (permissions.IsAuthenticated, IsStaffUser)

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)


class ActiveTemplateListView(generics.ListAPIView):
    queryset = ReportTemplate.objects.filter(is_active=True)
    serializer_class = ReportTemplateSerializer
    permission_classes = (permissions.IsAuthenticated,)


class DynamicReportUserViewSet(viewsets.ModelViewSet):
    serializer_class = DynamicReportSerializer
    permission_classes = (permissions.IsAuthenticated,)

    def get_queryset(self):
        return DynamicReport.objects.filter(user=self.request.user)

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    @action(detail=True, methods=['get'])
    def pdf(self, request, pk=None):
        report = self.get_object()
        return generate_dynamic_report_pdf(report)


class DynamicReportAdminViewSet(viewsets.ModelViewSet):
    queryset = DynamicReport.objects.all()
    serializer_class = DynamicReportSerializer
    permission_classes = (permissions.IsAuthenticated, IsStaffUser)
    http_method_names = ['get', 'delete', 'head', 'options']

    @action(detail=True, methods=['get'])
    def pdf(self, request, pk=None):
        report = self.get_object()
        return generate_dynamic_report_pdf(report)

TEAL = HexColor('#1A6B5A')
TEAL_MID = HexColor('#2A8A72')
TEAL_LIGHT = HexColor('#D6EDE8')
TEAL_PALE = HexColor('#EEF7F5')
INK = HexColor('#1C1B18')
MUTED = HexColor('#767269')
MUTED_LIGHT = HexColor('#9E9B94')
RULE = HexColor('#E0DED8')
WHITE = HexColor('#FFFFFF')

PDF_MARGIN = 2.5 * cm
PDF_WIDTH, PDF_HEIGHT = A4


def _draw_logo(doc, x, y, size=22):
    doc.setFillColor(TEAL_PALE)
    doc.setStrokeColor(TEAL)
    doc.setLineWidth(1.2)
    r = size
    doc.roundRect(x, y - r, r, r, 5, fill=1, stroke=1)
    inner = r * 0.25
    for dy in [r * 0.5, r * 0.3, r * 0.1]:
        doc.line(x + inner, y - dy, x + r - inner, y - dy)
    doc.setFillColor(TEAL)
    cx = x + r - inner
    cy = y - r * 0.1
    doc.circle(cx, cy, 2.5, fill=1)


def _pdf_header(doc, y, title, page_num):
    doc.setStrokeColor(TEAL)
    doc.setLineWidth(3)
    doc.line(PDF_MARGIN, y, PDF_WIDTH - PDF_MARGIN, y)
    y -= 12

    _draw_logo(doc, PDF_MARGIN, y - 10)
    doc.setFillColor(INK)
    doc.setFont('Helvetica-Bold', 12)
    fw = doc.stringWidth('Fieldnote', 'Helvetica-Bold', 12)
    doc.drawString(PDF_MARGIN + 28, y - 13, 'Fieldnote')
    doc.setFillColor(TEAL)
    doc.drawString(PDF_MARGIN + 28 + fw + 1, y - 13, '.')

    doc.setFillColor(INK)
    doc.setFont('Helvetica-Bold', 10)
    doc.drawRightString(PDF_WIDTH - PDF_MARGIN, y - 13, title)

    y -= 36
    doc.setStrokeColor(RULE)
    doc.setLineWidth(0.5)
    doc.line(PDF_MARGIN, y, PDF_WIDTH - PDF_MARGIN, y)
    y -= 16
    return y


def _pdf_meta_line(doc, y, text):
    doc.setFont('Helvetica', 8)
    doc.setFillColor(MUTED)
    doc.drawString(PDF_MARGIN, y, text)
    return y - 16


def _pdf_footer(doc, page_num):
    doc.setStrokeColor(RULE)
    doc.setLineWidth(0.5)
    doc.line(PDF_MARGIN, 1.8 * cm, PDF_WIDTH - PDF_MARGIN, 1.8 * cm)
    doc.setFont('Helvetica', 7)
    doc.setFillColor(MUTED_LIGHT)
    doc.drawString(PDF_MARGIN, 1.3 * cm, f'Generado el {datetime.now().strftime("%d/%m/%Y %H:%M")}')
    doc.drawRightString(PDF_WIDTH - PDF_MARGIN, 1.3 * cm, f'Página {page_num}')


def _pdf_field_label(doc, y, label):
    doc.setFillColor(TEAL)
    doc.setFont('Helvetica-Bold', 8)
    doc.drawString(PDF_MARGIN, y, label.upper())
    return y - 11


def _pdf_field_value(doc, y, value, font='Helvetica', size=9):
    doc.setFillColor(INK)
    doc.setFont(font, size)
    lines = _wrap_pdf(str(value), doc, font, size, PDF_WIDTH - 2 * PDF_MARGIN)
    for line in lines:
        doc.drawString(PDF_MARGIN, y, line)
        y -= 13
    return y - 4


MAX_IMAGE_SIZE = 5 * 1024 * 1024

def _pdf_image(doc, y, value):
    try:
        raw = value.split(',', 1)[1] if ',' in value else value
        if len(raw) > MAX_IMAGE_SIZE:
            doc.setFillColor(MUTED)
            doc.setFont('Helvetica', 8)
            doc.drawString(PDF_MARGIN, y, '(Imagen demasiado grande)')
            return y - 13, None
        img_data = base64.b64decode(raw)
        img_buf = io.BytesIO(img_data)
        max_w = PDF_WIDTH - 2 * PDF_MARGIN
        max_h = 7 * cm
        from reportlab.lib.utils import ImageReader
        img = ImageReader(img_buf)
        iw, ih = img.getSize()
        ratio = min(max_w / iw, max_h / ih, 1.0)
        dw, dh = iw * ratio, ih * ratio
        if y - dh < 3.5 * cm:
            return y, 'check_page'
        doc.drawImage(img, PDF_MARGIN, y - dh, width=dw, height=dh)
        return y - dh - 10, None
    except Exception:
        doc.setFillColor(MUTED)
        doc.setFont('Helvetica', 8)
        doc.drawString(PDF_MARGIN, y, '(Error al cargar imagen)')
        return y - 13, None


def _wrap_pdf(text, doc, font, size, max_width):
    words = text.split()
    lines = []
    current = ''
    for w in words:
        test = f'{current} {w}'.strip()
        if doc.stringWidth(test, font, size) > max_width:
            lines.append(current)
            current = w
        else:
            current = test
    if current:
        lines.append(current)
    return lines if lines else [text]


def generate_dynamic_report_pdf(report):
    buf = io.BytesIO()
    doc = canvas.Canvas(buf, pagesize=A4)
    y = PDF_HEIGHT - PDF_MARGIN
    page_num = 1

    doc.setTitle(f"Reporte - {report.template.name}")

    def check_page():
        nonlocal y, page_num
        if y < 3.5 * cm:
            _pdf_footer(doc, page_num)
            doc.showPage()
            page_num += 1
            y = PDF_HEIGHT - PDF_MARGIN
            y = _pdf_header(doc, y, report.template.name, page_num)

    y = _pdf_header(doc, y, report.template.name, page_num)

    meta = []
    if report.user:
        name = report.user.get_full_name() or report.user.username
        meta.append(f'Por: {name}')
    if report.created_at:
        meta.append(report.created_at.strftime('%d/%m/%Y'))
    y = _pdf_meta_line(doc, y, ' · '.join(meta))
    y -= 4

    fields = report.template.fields or []
    for field in fields:
        key = field.get('key', '')
        label = field.get('label', key)
        ftype = field.get('type', 'text')
        value = report.data.get(key, '')

        if ftype == 'repeat_group':
            count = int(report.data.get(field.get('repeat_count_field', ''), 0) or 0)
            subfields = field.get('repeat_fields', [])
            if count > 0 and subfields:
                y = _pdf_field_label(doc, y, label)
                y = _pdf_field_value(doc, y, f'{count} elemento(s)')
                indent = PDF_MARGIN + 14
                for i in range(count):
                    check_page()
                    doc.setFillColor(TEAL_MID)
                    doc.setFont('Helvetica-Bold', 8)
                    doc.drawString(indent, y, f'{label} #{i + 1}')
                    y -= 13
                    prefix = f'{key}_{i}'
                    for sf in subfields:
                        check_page()
                        sk = sf.get('key', '')
                        sftype = sf.get('type', 'text')
                        sv = report.data.get(f'{prefix}_{sk}', '')
                        if sv or sf.get('required'):
                            doc.setFillColor(TEAL)
                            doc.setFont('Helvetica-Bold', 7)
                            doc.drawString(indent, y, sf.get('label', sk).upper())
                            y -= 10
                            if sftype == 'image' and sv and sv.startswith('data:image'):
                                ny, action = _pdf_image(doc, y, sv)
                                if action == 'check_page':
                                    check_page()
                                    ny, _ = _pdf_image(doc, y, sv)
                                y = ny
                            else:
                                doc.setFillColor(INK)
                                doc.setFont('Helvetica', 8)
                                lines = _wrap_pdf(str(sv or '(sin respuesta)'), doc, 'Helvetica', 8, PDF_WIDTH - 2 * PDF_MARGIN - 14)
                                for line in lines:
                                    check_page()
                                    doc.drawString(indent, y, line)
                                    y -= 11
                            y -= 2
            continue

        if not value and not field.get('required'):
            continue

        check_page()
        y = _pdf_field_label(doc, y, label)

        if ftype == 'image' and value and value.startswith('data:image'):
            ny, action = _pdf_image(doc, y, value)
            if action == 'check_page':
                check_page()
                ny, _ = _pdf_image(doc, y, value)
            y = ny
        else:
            y = _pdf_field_value(doc, y, value or '(sin respuesta)')

    _pdf_footer(doc, page_num)
    doc.save()
    buf.seek(0)
    return HttpResponse(buf, content_type='application/pdf')


def generate_report_pdf(report):
    buf = io.BytesIO()
    doc = canvas.Canvas(buf, pagesize=A4)
    y = PDF_HEIGHT - PDF_MARGIN
    page_num = 1

    doc.setTitle(f"Reporte - {report.nombre_proyecto}")

    def check_page():
        nonlocal y, page_num
        if y < 3.5 * cm:
            _pdf_footer(doc, page_num)
            doc.showPage()
            page_num += 1
            y = PDF_HEIGHT - PDF_MARGIN
            y = _pdf_header(doc, y, report.nombre_proyecto, page_num)

    y = _pdf_header(doc, y, report.nombre_proyecto, page_num)

    meta = []
    if report.responsable:
        meta.append(f'Responsable: {report.responsable}')
    if report.cliente:
        meta.append(f'Cliente: {report.cliente}')
    if report.creado_en:
        meta.append(report.creado_en.strftime('%d/%m/%Y'))
    y = _pdf_meta_line(doc, y, ' · '.join(meta))
    y -= 4

    status_colors = {
        'completado': ('#1a7a42', '#e6f4ee'),
        'en_curso': ('#1A6B5A', '#D6EDE8'),
        'en_pausa': ('#B86800', '#FFF4E0'),
    }
    sc = status_colors.get(report.estado, ('#767269', '#EDECEA'))

    y = _pdf_field_label(doc, y, 'Estado')
    doc.setFillColor(HexColor(sc[1]))
    doc.roundRect(PDF_MARGIN, y - 12, 90, 16, 8, fill=1, stroke=0)
    doc.setFillColor(WHITE)
    doc.roundRect(PDF_MARGIN, y - 12, 90, 16, 8, fill=1, stroke=0)
    doc.setFillColor(HexColor(sc[0]))
    doc.setFont('Helvetica-Bold', 8)
    doc.drawString(PDF_MARGIN + 4, y - 10, report.get_estado_display().upper())
    y -= 20

    y = _pdf_field_label(doc, y, 'Avance')
    bar_h = 6
    bar_w = PDF_WIDTH - 2 * PDF_MARGIN
    pct = min(int(report.porcentaje or 0), 100)
    doc.setFillColor(TEAL_LIGHT)
    doc.roundRect(PDF_MARGIN, y - bar_h, bar_w, bar_h, 3, fill=1, stroke=0)
    pct_color = TEAL if pct >= 40 else HexColor('#C93535')
    fill_w = bar_w * pct / 100
    doc.setFillColor(pct_color)
    doc.roundRect(PDF_MARGIN, y - bar_h, fill_w, bar_h, 3, fill=1, stroke=0)
    doc.setFillColor(MUTED)
    doc.setFont('Helvetica', 7)
    doc.drawString(PDF_MARGIN + bar_w - 30, y - bar_h - 10, f'{pct}%')
    y -= 26

    field_defs = [
        ('Equipo', report.equipo),
        ('Fecha Inicio', str(report.fecha_inicio or '')),
        ('Fecha Fin', str(report.fecha_fin or '')),
        ('Descripción', report.descripcion),
        ('Objetivo General', report.objetivo_general),
        ('Objetivos Específicos', report.objetivos_esp),
        ('Logros', report.logros),
        ('Pendientes', report.pendientes),
        ('Riesgos', report.riesgos),
        ('Plan de Mitigación', report.mitigacion),
        ('Presupuesto Total', f'${report.presupuesto}' if report.presupuesto else ''),
        ('Presupuesto Usado', f'${report.presupuesto_usado}' if report.presupuesto_usado else ''),
        ('Recursos Extra', report.recursos_extra),
        ('Conclusión', report.conclusion),
        ('Próximos Pasos', report.proximos_pasos),
        ('Comentarios', report.comentarios),
    ]

    for label, value in field_defs:
        if not value:
            continue
        check_page()
        y = _pdf_field_label(doc, y, label)
        y = _pdf_field_value(doc, y, value)

    _pdf_footer(doc, page_num)
    doc.save()
    buf.seek(0)
    return HttpResponse(buf, content_type='application/pdf')
