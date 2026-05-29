from django.urls import path, include
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenRefreshView
from .views import (
    ReportViewSet, AdminReportViewSet, RegisterView,
    CustomTokenObtainPairView, UserDetailView,
    TemplateViewSet, ActiveTemplateListView,
    DynamicReportUserViewSet, DynamicReportAdminViewSet,
)

router = DefaultRouter()
router.register(r'reports', ReportViewSet, basename='report')
router.register(r'dynamic-reports', DynamicReportUserViewSet, basename='dynamic-report')

admin_router = DefaultRouter()
admin_router.register(r'reports', AdminReportViewSet, basename='admin-report')
admin_router.register(r'templates', TemplateViewSet, basename='admin-template')
admin_router.register(r'dynamic-reports', DynamicReportAdminViewSet, basename='admin-dynamic-report')

urlpatterns = [
    path('', include(router.urls)),
    path('admin/', include(admin_router.urls)),
    path('auth/register/', RegisterView.as_view(), name='auth-register'),
    path('auth/login/', CustomTokenObtainPairView.as_view(), name='token-obtain-pair'),
    path('auth/refresh/', TokenRefreshView.as_view(), name='token-refresh'),
    path('auth/me/', UserDetailView.as_view(), name='auth-me'),
    path('templates/', ActiveTemplateListView.as_view(), name='active-templates'),
]
