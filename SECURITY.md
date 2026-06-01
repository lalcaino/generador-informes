# Seguridad — FIELDNOTE

Este documento detalla todas las mitigaciones de seguridad aplicadas al proyecto, organizadas por categoría y severidad.

---

## Índice

1. [Autenticación y JWT](#1-autenticación-y-jwt)
2. [Rate Limiting (Límite de Peticiones)](#2-rate-limiting-límite-de-peticiones)
3. [Cabeceras de Seguridad HTTP](#3-cabeceras-de-seguridad-http)
4. [Content Security Policy (CSP)](#4-content-security-policy-csp)
5. [Validación de Entradas (Serializers)](#5-validación-de-entradas-serializers)
6. [Límites de Subida (Upload Limits)](#6-límites-de-subida-upload-limits)
7. [Cookies y Sesión](#7-cookies-y-sesión)
8. [CORS (Cross-Origin Resource Sharing)](#8-cors-cross-origin-resource-sharing)
9. [Seguridad en PDF](#9-seguridad-en-pdf)
10. [Dependencias](#10-dependencias)
11. [Referencias](#11-referencias)

---

## 1. Autenticación y JWT

### Problema
- El proyecto aceptaba `Bearer` y `JWT` como header de autenticación, duplicando la superficie de ataque.
- Los refresh tokens rotados no se invalidaban (un token robado servía indefinidamente).
- No se registraba el último login del usuario.

### Mitigación

| Cambio | Archivo | Línea |
|--------|---------|-------|
| Solo `Bearer` como header JWT válido | `settings.py` | `AUTH_HEADER_TYPES: ('Bearer',)` |
| Blacklist de refresh tokens al rotar | `settings.py` | `BLACKLIST_AFTER_ROTATION: True` |
| Registro de último login | `settings.py` | `UPDATE_LAST_LOGIN: True` |
| Migración de `token_blacklist` | `reports/migrations/` | 12 tablas creadas |

**Cómo funciona**: Cuando un usuario refresca su token, el refresh anterior se marca como `blacklisted` en la base de datos. Si un atacante roba ese token, no puede reutilizarlo. El frontend también guarda el nuevo refresh token que devuelve la rotación (`api.js:41`).

---

## 2. Rate Limiting (Límite de Peticiones)

### Problema
- Los endpoints `/api/auth/login/` y `/api/auth/register/` no tenían límite de peticiones.
- Un atacante podía hacer fuerza bruta de contraseñas sin restricción.

### Mitigación

| Cambio | Archivo | Línea |
|--------|---------|-------|
| Throttle anónimo: 20 peticiones/hora | `settings.py` | `'anon': '20/hour'` |
| Throttle autenticado: 200 peticiones/hora | `settings.py` | `'user': '200/hour'` |

**Cómo funciona**: Django REST Framework rechaza peticiones que exceden el límite con HTTP 429. El usuario anónimo (sin token) tiene un límite bajo para prevenir brute force. El usuario autenticado tiene un límite más alto para operaciones normales.

---

## 3. Cabeceras de Seguridad HTTP

### Problema
- El servidor no enviaba cabeceras de seguridad críticas, exponiendo el frontend a ataques como clickjacking, MIME sniffing y XSS antiguos.

### Mitigación

| Cabecera | Valor | Efecto |
|----------|-------|--------|
| `X-Content-Type-Options` | `nosniff` | Evita que el navegador adivine el MIME type |
| `X-Frame-Options` | `DENY` | Previene clickjacking (no se puede incrustar en iframe) |
| `X-XSS-Protection` | `1; mode=block` | Activa el filtro XSS del navegador |
| `Referrer-Policy` | `same-origin` | No envía Referrer a orígenes externos |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | Desactiva APIs sensibles |
| `Strict-Transport-Security` | `31536000s` (1 año) | Fuerza HTTPS en producción |
| `Content-Security-Policy` | (ver sección 4) | Controla qué recursos puede cargar el navegador |

Archivo: `backend/reports/middleware.py` — `SecurityHeadersMiddleware`

---

## 4. Content Security Policy (CSP)

### Problema
- Sin CSP, un atacante podía inyectar scripts maliciosos (XSS) y el navegador los ejecutaría.

### Mitigación

```
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline' https://fonts.googleapis.com;
font-src 'self' https://fonts.gstatic.com;
img-src 'self' data:;
connect-src 'self';
form-action 'self';
frame-ancestors 'none';
base-uri 'self'
```

| Directiva | Lo que protege |
|-----------|----------------|
| `script-src 'self'` | Solo scripts del mismo origen. No scripts inline ni externos |
| `style-src 'self' 'unsafe-inline'` | Estilos propios + Google Fonts necesario para FIELDNOTE |
| `font-src 'self' https://fonts.gstatic.com` | Solo fuentes de Google Fonts |
| `img-src 'self' data:` | Solo imágenes propias o base64 (necesario para los reportes) |
| `connect-src 'self'` | Solo peticiones fetch/XHR al mismo origen |
| `form-action 'self'` | Formularios solo envían al mismo origen |
| `frame-ancestors 'none'` | No se puede embeker en iframes |
| `base-uri 'self'` | Previene inyección de base tags |

---

## 5. Validación de Entradas (Serializers)

### Problema
- Los serializers usaban `fields = '__all__'`, exponiendo campos internos no intencionados.
- No se validaba el formato del email, longitud de username, o estructura de los JSON.
- No se verificaba unicidad del email en registro.

### Mitigación

| Serializer | Cambio | Archivo |
|------------|--------|---------|
| `ReportSerializer` | Campos explícitos (17 fields) | `serializers.py:77-85` |
| `AdminReportSerializer` | Campos explícitos (18 fields) | `serializers.py:13-22` |
| `ReportTemplateSerializer` | Validación de schema de fields | `serializers.py:91-101` |
| `DynamicReportSerializer` | Validación de tamaño de data (10MB máx) | `serializers.py:106-112` |
| `RegisterSerializer` | Email único, username ≥3 chars | `serializers.py:36-47` |

**Campos eliminados de la exposición pública**: Ninguno crítico (los modelos no tenían campos secretos), pero la práctica previene futuros leaks si se agregan campos sensibles.

---

## 6. Límites de Subida (Upload Limits)

### Problema
- Django acepta por defecto 2.5MB en peticiones. Sin límite explícito, un atacante podía enviar peticiones de varios GB (DoS).
- Los reportes dinámicos almacenan imágenes en base64 como JSON, sin límite de tamaño.

### Mitigación

| Límite | Valor | Archivo |
|--------|-------|---------|
| `DATA_UPLOAD_MAX_MEMORY_SIZE` | 5 MB | `settings.py` |
| `FILE_UPLOAD_MAX_MEMORY_SIZE` | 5 MB | `settings.py` |
| `DATA_UPLOAD_MAX_NUMBER_FIELDS` | 1000 | `settings.py` |
| Máximo base64 en PDF | 5 MB por imagen | `views.py` (`MAX_IMAGE_SIZE`) |
| Máximo data JSON en DynamicReport | 10 MB | `serializers.py` |

---

## 7. Cookies y Sesión

### Problema
- Las cookies de sesión y CSRF no tenían flags de seguridad.
- La sesión persistía aunque el usuario cerrara el navegador.

### Mitigación

| Flag | Valor | Efecto |
|------|-------|--------|
| `SESSION_COOKIE_HTTPONLY` | `True` | JavaScript no puede leer la cookie |
| `SESSION_COOKIE_SECURE` | `True` (producción) | Solo se envía por HTTPS |
| `CSRF_COOKIE_HTTPONLY` | `True` | JS no puede leer el token CSRF |
| `CSRF_COOKIE_SECURE` | `True` (producción) | Solo por HTTPS |
| `SESSION_EXPIRE_AT_BROWSER_CLOSE` | `True` | La sesión se invalida al cerrar el navegador |

Archivo: `settings.py` (líneas 28-35)

---

## 8. CORS (Cross-Origin Resource Sharing)

### Problema
- CORS permitía cualquier origen en desarrollo (config default).
- Cabeceras expuestas no controladas.

### Mitigación

| Configuración | Valor |
|---------------|-------|
| `CORS_ALLOWED_ORIGINS` | Lista explícita de orígenes |
| `CORS_ALLOW_CREDENTIALS` | `True` |
| `CORS_EXPOSE_HEADERS` | Solo `Content-Type`, `X-CSRFToken` |
| `CORS_PREFLIGHT_MAX_AGE` | 86400s (1 día) — cachea preflight |

**Orígenes permitidos** (`.env`):
- `http://localhost:5173` (Vite dev)
- `http://localhost:5174` (Vite dev alternativo)
- `http://192.168.100.12:5173` (acceso LAN/móvil)

---

## 9. Seguridad en PDF

### Problema
- El generador de PDF aceptaba cualquier base64 sin validación de tamaño.
- Un atacante podía generar PDFs con imágenes de tamaño arbitrario (DoS de memoria).

### Mitigación

| Validación | Archivo | Línea |
|------------|---------|-------|
| `MAX_IMAGE_SIZE = 5 * 1024 * 1024` | `views.py` | 133 |
| Rechazo temprano de imágenes >5MB | `views.py` | 138-141 |

---

## 10. Dependencias

### Problema
- `reportlab` no estaba en `requirements.txt` a pesar de ser necesario para PDFs.
- Una instalación limpia fallaría al intentar generar PDFs.

### Mitigación

| Paquete | Versión | Razón |
|---------|---------|-------|
| `reportlab` | `>=4.0,<5.0` | Generación de PDFs |
| `Django` | `>=4.2,<5.0` | Framework |
| `djangorestframework` | `>=3.14,<4.0` | API REST |
| `djangorestframework-simplejwt` | `>=5.3,<6.0` | JWT auth |
| `django-cors-headers` | `>=4.3` | CORS |
| `python-decouple` | `>=3.8` | Config via `.env` |

---

## 11. Referencias

Las mitigaciones se basan en los 754 skills de ciberseguridad instalados en `.agents/skills/` del repositorio [Anthropic-Cybersecurity-Skills](https://github.com/mukul975/Anthropic-Cybersecurity-Skills), que cubren 26 dominios de seguridad mapeados a los frameworks:

| Framework | Habilidades aplicadas |
|-----------|----------------------|
| **MITRE ATT&CK** | T1071 (C2), T1110 (Brute Force), T1190 (Exploit Public-Facing) |
| **NIST CSF 2.0** | PR.AC (Access Control), PR.DS (Data Security), DE.CM (Continuous Monitoring) |
| **OWASP Top 10** | A01 (Broken Access Control), A03 (Injection), A05 (Security Misconfiguration) |
| **MITRE D3FEND** | D3-NTA (Network Traffic Analysis), D3-MA (Memory Analysis) |

Skills específicos consultados:
- `testing-for-json-web-token-vulnerabilities`
- `testing-api-authentication-weaknesses`
- `testing-cors-misconfiguration`
- `testing-for-sensitive-data-exposure`
- `testing-for-broken-access-control`
- `testing-for-xss-vulnerabilities`
- `testing-api-for-broken-object-level-authorization`
- `securing-github-actions-workflows`
