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

PRIMARY = HexColor('#2dd4bf')
DARK = HexColor('#131313')
GRAY = HexColor('#6b7280')
LIGHT_BG = HexColor('#f3f4f6')

def generate_dynamic_report_pdf(report):
    buf = io.BytesIO()
    doc = canvas.Canvas(buf, pagesize=A4)
    width, height = A4
    margin = 2.5 * cm
    y = height - margin
    page_num = 1

    def draw_footer():
        nonlocal page_num
        doc.setFont('Helvetica', 8)
        doc.setFillColor(GRAY)
        doc.drawString(margin, 1.5 * cm, f'Generado el {datetime.now().strftime("%d/%m/%Y %H:%M")}')
        doc.drawRightString(width - margin, 1.5 * cm, f'Página {page_num}')
        doc.setStrokeColor(HexColor('#e5e7eb'))
        doc.line(margin, 1.8 * cm, width - margin, 1.8 * cm)

    def check_page():
        nonlocal y, page_num
        if y < 4 * cm:
            draw_footer()
            doc.showPage()
            page_num += 1
            y = height - margin
            draw_header_area()

    def draw_header_area():
        nonlocal y
        doc.setFillColor(PRIMARY)
        doc.setFont('Helvetica-Bold', 22)
        doc.drawString(margin, y, 'REPORTE')
        doc.setFillColor(DARK)
        doc.setFont('Helvetica', 9)
        doc.drawString(margin, y - 14, f'Generado: {datetime.now().strftime("%d/%m/%Y")}')
        doc.setStrokeColor(PRIMARY)
        doc.setLineWidth(2)
        doc.line(margin, y - 22, width - margin, y - 22)
        y -= 36

    def draw_field(label, value, field_type='text'):
        nonlocal y
        check_page()
        doc.setFillColor(PRIMARY)
        doc.setFont('Helvetica-Bold', 10)
        doc.drawString(margin, y, label.upper())
        y -= 14
        if field_type == 'image' and value and value.startswith('data:image'):
            try:
                img_data = base64.b64decode(value.split(',', 1)[1])
                img_buf = io.BytesIO(img_data)
                max_w = width - 2 * margin
                max_h = 8 * cm
                from reportlab.lib.utils import ImageReader
                img = ImageReader(img_buf)
                iw, ih = img.getSize()
                ratio = min(max_w / iw, max_h / ih, 1.0)
                dw, dh = iw * ratio, ih * ratio
                if y - dh < 4 * cm:
                    check_page()
                doc.drawImage(img, margin, y - dh, width=dw, height=dh)
                y -= dh + 10
            except Exception:
                doc.setFillColor(GRAY)
                doc.setFont('Helvetica', 9)
                doc.drawString(margin, y, '(Error al cargar imagen)')
                y -= 14
        else:
            doc.setFillColor(DARK)
            doc.setFont('Helvetica', 10)
            lines = _wrap_pdf(str(value), doc, 'Helvetica', 10, width - 2 * margin)
            for line in lines:
                check_page()
                doc.drawString(margin, y, line)
                y -= 14
        y -= 6

    doc.setTitle(f"Reporte - {report.template.name}")

    draw_header_area()

    doc.setFillColor(GRAY)
    doc.setFont('Helvetica', 10)
    doc.drawString(margin, y, f'Plantilla: {report.template.name}')
    y -= 14
    doc.drawString(margin, y, f'Usuario: {report.user.get_full_name() or report.user.username}')
    y -= 14
    doc.drawString(margin, y, f'Email: {report.user.email}')
    y -= 14
    doc.drawString(margin, y, f'Fecha: {report.created_at.strftime("%d/%m/%Y")}')
    y -= 24

    doc.setStrokeColor(HexColor('#e5e7eb'))
    doc.setLineWidth(1)
    doc.line(margin, y, width - margin, y)
    y -= 20

    fields = report.template.fields or []
    for field in fields:
        key = field.get('key', '')
        label = field.get('label', key)
        ftype = field.get('type', 'text')

        if ftype == 'repeat_group':
            count = int(report.data.get(field.get('repeat_count_field', ''), 0) or 0)
            subfields = field.get('repeat_fields', [])
            if count > 0 and subfields:
                draw_field(label, f'{count} elemento(s)')
                for i in range(count):
                    prefix = f'{key}_{i}'
                    draw_field(f'{label} #{i + 1}', '', 'text')
                    for sf in subfields:
                        sk = sf.get('key', '')
                        sftype = sf.get('type', 'text')
                        sv = report.data.get(f'{prefix}_{sk}', '')
                        if sv or sf.get('required'):
                            draw_field(sf.get('label', sk), sv or '(sin respuesta)', sftype)
            continue

        value = report.data.get(key, '')
        if value or field.get('required'):
            draw_field(label, value or '(sin respuesta)', ftype)

    draw_footer()
    doc.save()
    buf.seek(0)
    return HttpResponse(buf, content_type='application/pdf')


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


def generate_report_pdf(report):
    buf = io.BytesIO()
    doc = canvas.Canvas(buf, pagesize=A4)
    width, height = A4
    y = height - 2 * cm

    doc.setTitle(f"Reporte - {report.nombre_proyecto}")
    doc.setFont("Helvetica-Bold", 18)
    doc.drawString(2 * cm, y, report.nombre_proyecto)
    y -= 1.5 * cm

    doc.setFont("Helvetica", 10)
    lines = [
        f"Responsable: {report.responsable}",
        f"Equipo: {report.equipo}",
        f"Cliente: {report.cliente}",
        f"Fecha inicio: {report.fecha_inicio}  |  Fecha fin: {report.fecha_fin}",
        f"Estado: {report.get_estado_display()}  |  Avance: {report.porcentaje}%",
        "",
        f"Descripción:",
        _wrap(report.descripcion, doc, 2 * cm, 16 * cm),
        "",
        f"Objetivo General:",
        _wrap(report.objetivo_general, doc, 2 * cm, 16 * cm),
        "",
        f"Objetivos Específicos:",
        _wrap(report.objetivos_esp, doc, 2 * cm, 16 * cm),
        "",
        f"Logros:",
        _wrap(report.logros, doc, 2 * cm, 16 * cm),
        "",
        f"Pendientes:",
        _wrap(report.pendientes, doc, 2 * cm, 16 * cm),
        "",
        f"Riesgos: {report.riesgos}",
        f"Migigación: {report.mitigacion}",
        "",
        f"Presupuesto: ${report.presupuesto}  |  Usado: ${report.presupuesto_usado}",
        f"Recursos extra: {report.recursos_extra}",
        "",
        f"Conclusión:",
        _wrap(report.conclusion, doc, 2 * cm, 16 * cm),
        "",
        f"Próximos pasos:",
        _wrap(report.proximos_pasos, doc, 2 * cm, 16 * cm),
    ]

    for line in lines:
        if y < 3 * cm:
            doc.showPage()
            doc.setFont("Helvetica", 10)
            y = height - 2 * cm
        if isinstance(line, list):
            for sub in line:
                doc.drawString(2 * cm, y, sub)
                y -= 0.5 * cm
        else:
            doc.drawString(2 * cm, y, line)
            y -= 0.5 * cm

    doc.save()
    buf.seek(0)
    return HttpResponse(buf, content_type='application/pdf')

def _wrap(text, doc, x, max_width):
    words = text.split()
    lines = []
    current = ""
    for w in words:
        test = f"{current} {w}".strip()
        if doc.stringWidth(test, "Helvetica", 10) > max_width:
            lines.append(current)
            current = w
        else:
            current = test
    if current:
        lines.append(current)
    return lines if lines else [text]
