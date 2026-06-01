from rest_framework import serializers
from django.contrib.auth.models import User
from django.contrib.auth.password_validation import validate_password
from .models import Report, ReportTemplate, DynamicReport

class UserSerializer(serializers.ModelSerializer):
    class Meta:
        model = User
        fields = ('id', 'username', 'email', 'first_name', 'last_name', 'is_staff')

class AdminReportSerializer(serializers.ModelSerializer):
    username = serializers.SerializerMethodField()

    class Meta:
        model = Report
        fields = (
            'id', 'user', 'username', 'nombre_proyecto', 'responsable', 'equipo', 'cliente',
            'fecha_inicio', 'fecha_fin', 'descripcion', 'objetivo_general', 'objetivos_esp',
            'estado', 'porcentaje', 'logros', 'pendientes', 'riesgos', 'mitigacion',
            'presupuesto', 'presupuesto_usado', 'recursos_extra', 'conclusion',
            'proximos_pasos', 'comentarios', 'creado_en', 'actualizado_en',
        )
        read_only_fields = ('creado_en', 'actualizado_en', 'user')

    def get_username(self, obj):
        return obj.user.username if obj.user else '—'

class RegisterSerializer(serializers.ModelSerializer):
    password = serializers.CharField(write_only=True, required=True, validators=[validate_password])
    password2 = serializers.CharField(write_only=True, required=True)

    class Meta:
        model = User
        fields = ('username', 'email', 'password', 'password2', 'first_name', 'last_name')
        extra_kwargs = {
            'email': {'required': True},
            'first_name': {'required': True},
            'last_name': {'required': True},
        }

    def validate_email(self, value):
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError('Este correo ya está registrado.')
        return value

    def validate_username(self, value):
        if len(value) < 3:
            raise serializers.ValidationError('El usuario debe tener al menos 3 caracteres.')
        return value

    def validate(self, attrs):
        if attrs['password'] != attrs['password2']:
            raise serializers.ValidationError({"password": "Las contraseñas no coinciden."})
        return attrs

    def create(self, validated_data):
        validated_data.pop('password2')
        user = User.objects.create_user(**validated_data)
        return user

class LoginSerializer(serializers.Serializer):
    username = serializers.CharField()
    password = serializers.CharField()

class ReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = Report
        fields = (
            'id', 'nombre_proyecto', 'responsable', 'equipo', 'cliente',
            'fecha_inicio', 'fecha_fin', 'descripcion', 'objetivo_general', 'objetivos_esp',
            'estado', 'porcentaje', 'logros', 'pendientes', 'riesgos', 'mitigacion',
            'presupuesto', 'presupuesto_usado', 'recursos_extra', 'conclusion',
            'proximos_pasos', 'comentarios', 'creado_en', 'actualizado_en',
        )
        read_only_fields = ('creado_en', 'actualizado_en', 'user')


class ReportTemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model = ReportTemplate
        fields = ('id', 'name', 'description', 'fields', 'is_active', 'created_by', 'created_at', 'updated_at')
        read_only_fields = ('created_by', 'created_at', 'updated_at')

    def validate_fields(self, value):
        if not isinstance(value, list):
            raise serializers.ValidationError('Los campos deben ser una lista.')
        for field in value:
            if not isinstance(field, dict):
                raise serializers.ValidationError('Cada campo debe ser un objeto.')
            if 'key' not in field or 'label' not in field:
                raise serializers.ValidationError('Cada campo debe tener "key" y "label".')
        return value


class DynamicReportSerializer(serializers.ModelSerializer):
    template_name = serializers.CharField(source='template.name', read_only=True)
    username = serializers.CharField(source='user.username', read_only=True)

    class Meta:
        model = DynamicReport
        fields = ('id', 'template', 'template_name', 'user', 'username', 'data', 'created_at', 'updated_at')
        read_only_fields = ('user', 'created_at', 'updated_at')

    def validate_data(self, value):
        if not isinstance(value, dict):
            raise serializers.ValidationError('Los datos deben ser un objeto.')
        MAX_DATA_SIZE = 10 * 1024 * 1024
        import json
        if len(json.dumps(value)) > MAX_DATA_SIZE:
            raise serializers.ValidationError('Los datos exceden el tamaño máximo permitido.')
        return value
