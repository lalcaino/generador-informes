# FIELDNOTE — Gestión de Reportes

Aplicación full-stack para generar, gestionar y descargar informes de proyectos con autenticación JWT, panel de administración y generación de PDF profesional con estética **FIELDNOTE**.

Soporta informes **tradicionales** (formulario fijo de 20 campos) e informes **dinámicos** basados en plantillas configurables por el admin (campos: texto, número, fecha, email, select, image, repeat_group).

- **Backend**: Django 4 + Django REST Framework + SimpleJWT
- **Frontend**: React 18 + Vite + Tailwind CSS 3
- **Base de datos**: SQLite3 (dev) / PostgreSQL (producción)
- **Diseño**: FIELDNOTE — papel reciclado #FAFAF8, teal #1A6B5A, tipografía Sora + JetBrains Mono + Fraunces
- **PDF**: ReportLab con paleta FIELDNOTE, logo Fieldnote, barras de progreso, imágenes, páginas numeradas
- **Seguridad**: CSP, rate limiting, JWT hardening, validación de inputs, cabeceras HTTP estrictas

---

## Tabla de Contenidos

1. [Estructura del Proyecto](#estructura-del-proyecto)
2. [Requisitos](#requisitos)
3. [Instalación y Ejecución](#instalación-y-ejecución)
   - [Backend](#1-backend)
   - [Frontend](#2-frontend)
   - [Seed de Plantillas de Ejemplo](#seed-de-plantillas-de-ejemplo)
4. [Autenticación](#autenticación)
5. [API Endpoints](#api-endpoints)
6. [Modelos de Datos](#modelos-de-datos)
7. [Sistema de Plantillas](#sistema-de-plantillas)
8. [Componentes Frontend](#componentes-frontend)
9. [Generación de PDF](#generación-de-pdf)
10. [Diseño y Tema FIELDNOTE](#diseño-y-tema-fieldnote)
11. [Seguridad](#seguridad)
12. [Script Independiente](#script-independiente-mainpy)
13. [Acceso desde la Red Local](#acceso-desde-la-red-local)
14. [Solución de Problemas](#solución-de-problemas)
15. [Comandos Rápidos](#comandos-rápidos)

---

## Estructura del Proyecto

```
documentadortea/
│
├── main.py                          # Script prototipo CLI (genera PDF por terminal)
│
└── report-system/                   # Aplicación principal
    ├── README.md
    ├── SECURITY.md                  # Documentación completa de mitigaciones de seguridad
    │
    ├── backend/                     # Django REST Framework
    │   ├── .env                     # Variables de entorno (DEBUG=False en prod)
    │   ├── manage.py                # Entrypoint de Django
    │   ├── requirements.txt         # Dependencias Python (incluye reportlab)
    │   ├── db.sqlite3               # Base de datos SQLite (dev)
    │   ├── report_system/           # Configuración del proyecto Django
    │   │   ├── settings.py          # Settings (JWT, rate limiting, CORS, seguridad)
    │   │   ├── urls.py              # URLs raíz
    │   │   └── wsgi.py              # WSGI
    │   └── reports/                 # App principal
    │       ├── models.py            # Modelos: Report, ReportTemplate, DynamicReport
    │       ├── serializers.py       # Serializers DRF (validación explícita)
    │       ├── auth_serializers.py  # Serializer JWT personalizado (login con username o email)
    │       ├── views.py             # ViewSets + generación PDF FIELDNOTE
    │       ├── urls.py              # Rutas API (router + admin_router)
    │       ├── middleware.py        # CSP + security headers
    │       ├── admin.py             # Config Django Admin
    │       └── management/
    │           └── commands/
    │               └── seed_templates.py  # Comando para crear plantillas de ejemplo
    │
    └── frontend/                    # React + Vite
        ├── index.html               # HTML entry point (Fieldnote — Gestión de Reportes)
        ├── vite.config.js           # Dev server (host 0.0.0.0 para LAN) + proxy /api
        ├── tailwind.config.js       # Tema FIELDNOTE completo (colores, fuentes, espaciado)
        ├── postcss.config.js
        ├── package.json
        └── src/
            ├── main.jsx             # Entrypoint React
            ├── App.jsx              # Router + guards de autenticación
            ├── api.js               # Cliente Axios (JWT interceptor + refresh rotation)
            ├── index.css            # Tailwind + FIELDNOTE paper texture, scrollbar
            └── components/
                ├── Login.jsx         # Login/Registro con parallax blobs
                ├── Dashboard.jsx     # Lista fusionada + sort + multi-select + batch download
                ├── ReportForm.jsx    # Formulario multi-step, imágenes, repeat_group recursivo
                ├── ReportDetail.jsx  # Vista detalle con status badge, progress bar, imágenes
                └── AdminPanel.jsx    # 3 tabs: Reportes, Plantillas (CRUD), Respuestas


```

---

## Requisitos

- **Python** 3.8+
- **Node.js** 16+ y npm
- **PostgreSQL** (opcional, por defecto usa SQLite3)

### Dependencias Python

Las dependencias están en `backend/requirements.txt`:

```
Django>=4.2,<5.0
djangorestframework>=3.14,<4.0
djangorestframework-simplejwt>=5.3,<6.0
psycopg2-binary>=2.9,<3.0        # Solo para PostgreSQL
python-decouple>=3.8
django-cors-headers>=4.3
reportlab>=4.0                    # Generación de PDF profesional
```

---

## Instalación y Ejecución

### 1. Backend

```bash
cd report-system/backend

# Crear y activar entorno virtual
python -m venv venv
# Windows:
venv\Scripts\activate
# Linux/Mac:
# source venv/bin/activate

# Instalar dependencias
pip install -r requirements.txt

# Migraciones
python manage.py makemigrations
python manage.py migrate

# Crear superusuario (para Django Admin y staff)
python manage.py createsuperuser

# (Opcional) Crear plantillas de ejemplo
python manage.py seed_templates

# Iniciar servidor
python manage.py runserver
```

El backend queda en `http://localhost:8000`.

### 2. Frontend

```bash
cd ../frontend
npm install
npm run dev
```

El frontend queda en `http://localhost:5173`. El `vite.config.js` tiene un proxy que redirige `/api` al backend en `localhost:8000`.

### Seed de Plantillas de Ejemplo

```bash
cd backend
python manage.py seed_templates
```

Crea 3 plantillas predefinidas (Informe Completo de Mascota, Mantenimiento de Antenas, Reporte de Funciones Semanal).

---

## Autenticación

El sistema usa **JWT (JSON Web Tokens)** con `djangorestframework-simplejwt` y `token_blacklist`.

### Flujo

1. **Login**: `POST /api/auth/login/` — acepta username o email.
2. **Respuesta**: `{ access, refresh, user }`.
3. **Almacenamiento**: `access_token`, `refresh_token` e `is_staff` en `localStorage`.
4. **Interceptor**: Axios agrega `Authorization: Bearer {access_token}` a cada request.
5. **Refresh rotation**: Si 401, intenta `POST /api/auth/refresh/`. Si el backend devuelve un nuevo refresh token (rotación), se guarda automáticamente.
6. **Logout**: Se eliminan los tokens de `localStorage`.

### Guards de rutas

En `App.jsx`:
- Sin token → redirige a `/login`.
- Token presente y en `/login` → redirige a `/dashboard`.
- Rutas `/admin/*` requieren `is_staff === 'true'`.

### Endpoints

| Método | Endpoint | Auth | Descripción |
|---|---|---|---|
| POST | `/api/auth/login/` | Público | Login con username o email |
| POST | `/api/auth/register/` | Público | Registro de nuevo usuario |
| POST | `/api/auth/refresh/` | Público | Refrescar token (con rotación) |
| GET | `/api/auth/me/` | Bearer JWT | Datos del usuario autenticado |

---

## API Endpoints

### Reportes (`/api/reports/`)
Requiere `IsAuthenticated`. Cada usuario ve SOLO sus propios reportes.

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/reports/` | Listar mis reportes |
| POST | `/api/reports/` | Crear reporte |
| GET | `/api/reports/{id}/` | Ver detalle |
| PUT | `/api/reports/{id}/` | Actualizar |
| PATCH | `/api/reports/{id}/` | Actualización parcial |
| DELETE | `/api/reports/{id}/` | Eliminar |
| GET | `/api/reports/{id}/pdf/` | Descargar PDF tradicional |

### Admin Reportes (`/api/admin/reports/`)
Requiere `IsAuthenticated` + `IsStaffUser`. Ve TODOS los reportes (solo lectura).

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/admin/reports/` | Listar todos |
| GET | `/api/admin/reports/{id}/` | Ver detalle |
| GET | `/api/admin/reports/{id}/pdf/` | Descargar PDF |

### Plantillas (`/api/templates/`)
Requiere `IsAuthenticated`. Lista solo las plantillas activas.

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/templates/` | Listar plantillas activas |

### Admin Plantillas (`/api/admin/templates/`)
Requiere `IsAuthenticated` + `IsStaffUser`. CRUD completo.

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/admin/templates/` | Listar todas |
| POST | `/api/admin/templates/` | Crear plantilla |
| GET | `/api/admin/templates/{id}/` | Ver detalle |
| PUT | `/api/admin/templates/{id}/` | Actualizar |
| DELETE | `/api/admin/templates/{id}/` | Eliminar |

### Reportes Dinámicos (`/api/dynamic-reports/`)
Requiere `IsAuthenticated`. Cada usuario ve SOLO sus propios reportes dinámicos.

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/dynamic-reports/` | Listar mis reportes dinámicos |
| POST | `/api/dynamic-reports/` | Crear (`{ template: id, data: {...} }`) |
| GET | `/api/dynamic-reports/{id}/` | Ver detalle |
| DELETE | `/api/dynamic-reports/{id}/` | Eliminar |
| GET | `/api/dynamic-reports/{id}/pdf/` | Descargar PDF dinámico |

### Admin Reportes Dinámicos (`/api/admin/dynamic-reports/`)
Requiere `IsAuthenticated` + `IsStaffUser`. Ve TODOS los reportes dinámicos.

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/admin/dynamic-reports/` | Listar todos |
| GET | `/api/admin/dynamic-reports/{id}/` | Ver detalle |
| DELETE | `/api/admin/dynamic-reports/{id}/` | Eliminar |
| GET | `/api/admin/dynamic-reports/{id}/pdf/` | Descargar PDF |

---

## Modelos de Datos

### Model `Report`

Reporte tradicional con estructura fija de 20 campos: `nombre_proyecto`, `responsable`, `equipo`, `cliente`, `fecha_inicio`, `fecha_fin`, `descripcion`, `objetivo_general`, `objetivos_esp`, `estado`, `porcentaje`, `logros`, `pendientes`, `riesgos`, `mitigacion`, `presupuesto`, `presupuesto_usado`, `recursos_extra`, `conclusion`, `proximos_pasos`, `comentarios`.

Ordenamiento: `-creado_en`.

### Model `ReportTemplate`

Plantilla para reportes dinámicos. Campos:

| Campo | Tipo | Descripción |
|---|---|---|
| `name` | CharField(200) | Nombre de la plantilla |
| `description` | TextField | Descripción opcional |
| `fields` | JSONField | Lista de definiciones de campos |
| `is_active` | BooleanField | Si está activa para usuarios |
| `created_by` | FK → User | Admin que la creó |
| `created_at` | DateTimeField | Fecha de creación |
| `updated_at` | DateTimeField | Fecha de actualización |

**Tipos de campo**: `text`, `textarea`, `number`, `date`, `email`, `select`, `image`, `repeat_group`.

**`repeat_group`**: Grupo de sub-campos que se repite N veces según el valor de un campo numérico vinculado (`repeat_count_field`). Los datos usan claves compuestas: `{groupKey}_{índice}_{subFieldKey}`.

### Model `DynamicReport`

| Campo | Tipo | Descripción |
|---|---|---|
| `template` | FK → ReportTemplate | Plantilla usada |
| `user` | FK → User | Usuario que completó el reporte (se asigna automáticamente) |
| `data` | JSONField | Datos key-value (imágenes como base64 con prefijo `data:image/...`) |
| `created_at` | DateTimeField | Fecha de creación |
| `updated_at` | DateTimeField | Fecha de actualización |

Límite: `data` no puede superar 10MB (validado en serializer).

---

## Sistema de Plantillas

1. **Admin crea** una plantilla desde el Panel Admin → "Plantillas" → "Nueva Plantilla"
   - Editor visual con campos dinámicos, reordenables, configuración de tipo/opciones
   - Editor de `repeat_group` con sub-campos anidados (misma interfaz)
2. **Usuario ve** las plantillas activas como tarjetas seleccionables en `ReportForm`
3. **Usuario completa**: los campos `type=image` convierten a base64 vía `FileReader.readAsDataURL()`
4. **Usuario envía** → `POST /api/dynamic-reports/`
5. **Aparece** en Dashboard (fusionado con tradicionales) y Admin Panel

---

## Componentes Frontend

### `App.jsx` — Router Principal

| Ruta | Componente | Acceso |
|---|---|---|
| `/login` | Login | Público (redirige si autenticado) |
| `/dashboard` | Dashboard | Autenticado |
| `/report/create` | ReportForm | Autenticado |
| `/report/:id/edit` | ReportForm (edición) | Autenticado |
| `/report/:id` | ReportDetail | Autenticado |
| `/report/:id?type=dynamic` | ReportDetail (dinámico) | Autenticado |
| `/admin` | AdminPanel | Staff |
| `/admin/report/:id` | ReportDetail (admin) | Staff |

### `Login.jsx`
Login y registro en un mismo componente con animación de transición (opacity + scale). Efecto parallax en blobs de fondo. Testimonial decorativo en desktop. Botones sociales decorativos.

### `Dashboard.jsx`
- **Fusión**: Combina reportes tradicionales y dinámicos con discriminante `_type`.
- **Ordenamiento**: Reciente, antiguo, A-Z, Z-A.
- **Selección múltiple**: Checkboxes + descarga lote de PDFs.
- **Estadísticas**: 4 tarjetas (Total, Enviados, Borradores, Plantillas activas).
- **Responsive**: Sidebar desktop, menú avatar mobile, FAB flotante.

### `ReportForm.jsx`
Formulario inteligente con paso 0 de selección (plantillas activas como tarjetas). Si elige plantilla: formulario dinámico de 1 paso. Si elige "tradicional": 3 pasos con barra de progreso. `repeat_group` recursivo con compound keys.

### `ReportDetail.jsx`
Vista de detalle unificada. Reporte dinámico renderiza `Object.entries(report.data)` en grilla; si el valor empieza con `data:image`, renderiza `<img>`. Reporte tradicional renderiza campos fijos.

### `AdminPanel.jsx`
3 tabs:
- **"Reportes"**: Lista fusionada + filtros (creado por, estado, fecha)
- **"Plantillas"**: CRUD con editor visual de campos y sub-campos `repeat_group`
- **"Respuestas"**: Lista de DynamicReports con plantilla, usuario, fecha

---

## Generación de PDF

Los PDFs se generan con **ReportLab** usando la estética **FIELDNOTE**:

### PDF Dinámico (`generate_dynamic_report_pdf`)

- **Encabezado**: Barra teal #1A6B5A con logo Fieldnote + título
- **Metadatos**: Plantilla, usuario, email, fecha
- **Labels**: Teal uppercase
- **Campos**: Iteración sobre fields del template; `repeat_group` renderiza sub-campos indexados con separación visual
- **Imágenes**: Decodifica base64, escala a max 7cm alto manteniendo aspecto, con límite de 5MB por imagen
- **Paginación**: `check_page()` con footer automático (fecha + página)

### PDF Tradicional (`generate_report_pdf`)

- **Encabezado**: Logo Fieldnote + nombre del proyecto
- **Estado**: Badge coloreado según estado (completado=verde, en_curso=teal, en_pausa=amber)
- **Barra de progreso**: Legacy-style con color dinámico (teal si ≥40%, rojo si <40%)
- **Campos**: 20 campos fijos con labels teal uppercase

Ambos incluyen footer con timestamp y número de página.

---

## Diseño y Tema FIELDNOTE

El sistema visual **FIELDNOTE** evoca libretas de campo analógicas: papel reciclado, tinta negra, acentos teal, tipografía limpia.

### Colores

| Token | Hex | Uso |
|---|---|---|
| `white` | `#FAFAF8` | Fondo principal (papel reciclado) |
| `paper` | `#F4F3EE` | Superficies secundarias |
| `paper-2` | `#EDECEA` | Hover, bordes suaves |
| `ink` | `#1C1B18` | Texto principal |
| `ink-2` | `#2E2D29` | Texto secundario |
| `teal` | `#1A6B5A` | Acentos, botones, links |
| `teal-mid` | `#2A8A72` | Hover de acentos |
| `teal-light` | `#D6EDE8` | Backgrounds suaves |
| `teal-pale` | `#EEF7F5` | Backgrounds muy suaves |
| `muted` | `#9E9B94` | Texto placeholder, metadatos |
| `muted-2` | `#767269` | Texto deshabilitado |
| `rule` | `#E0DED8` | Bordes, separadores |
| `rule-2` | `#D0CEC8` | Bordes secundarios |
| `amber` | `#B86800` | Advertencias, en_pausa |
| `amber-pale` | `#FFF4E0` | Background advertencia |
| `red-soft` | `#C93535` | Errores |
| `done-green` | `#1a7a42` | Completado |
| `done-bg` | `#e6f4ee` | Background completado |

### Tipografía

| Rol | Fuente | Pesos |
|---|---|---|
| Display / Títulos grandes | Fraunces (serif) | 300, 500 |
| Headings / Body | Sora (sans-serif) | 400, 500, 600, 700 |
| Labels / Código | JetBrains Mono (monospace) | 400, 500 |

### Tamaños de fuente

| Token | Tamaño | Line-Height | Tracking |
|---|---|---|---|
| `display-lg` | 48px | 56px | -0.02em |
| `heading-xl` | 32px | 40px | -0.01em |
| `heading-lg` | 24px | 32px | — |
| `heading-md` | 18px | 26px | — |
| `body-lg` | 16px | 28px | — |
| `body-md` | 14px | 22px | — |
| `body-sm` | 13px | 20px | — |
| `label-md` | 12px | 16px | 0.05em |
| `label-sm` | 10px | 14px | 0.05em |
| `mono-sm` | 11px | 16px | 0.04em |

### Paper texture

El fondo del cuerpo usa una textura SVG de fractal noise con opacidad 1.8%, simulando papel reciclado físico. Las cards (`paper-card`) son blancas con borde sutil `rule`.

---

## Seguridad

Todas las mitigaciones están detalladas en [`SECURITY.md`](./SECURITY.md). Resumen:

| Categoría | Mitigación |
|---|---|
| **JWT** | `BLACKLIST_AFTER_ROTATION=True`, `AUTH_HEADER_TYPES: ('Bearer',)`, refresh rotation desde el frontend |
| **Rate Limiting** | 20 requests/hora anónimo, 200/hora autenticado |
| **CSP** | Middleware propio: `default-src 'self'`, scripts/fonts restringidos |
| **Headers** | `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: same-origin`, `Permissions-Policy` restrictiva |
| **HSTS** | `31536000` segundos (1 año) |
| **Upload** | `DATA_UPLOAD_MAX_MEMORY_SIZE=5MB`, validación tamaño imágenes en PDF (5MB), límite 10MB en DynamicReport.data |
| **Serializers** | Campos explícitos (sin `fields='__all__'`), validación email único, username ≥3 chars |
| **Cookies** | `httponly`, `secure`, session expire on browser close |
| **CORS** | Orígenes explícitos en `.env` |
| **Referencias** | MITRE ATT&CK, NIST CSF 2.0, MITRE ATLAS, D3FEND, NIST AI RMF |

---

---

## Script Independiente (`main.py`)

En la raíz del repositorio hay un script `main.py` que fue el prototipo original. Genera un PDF por terminal con 19 datos en 6 secciones. No requiere Django ni React.

---

## Acceso desde la Red Local

El frontend se sirve en `0.0.0.0` para acceso desde dispositivos móviles en la misma red:

```bash
cd frontend
npm run dev          # Sirve en 0.0.0.0:5173
```

El backend acepta conexiones desde `192.168.100.12` (configurado en `.env`:
`ALLOWED_HOSTS` y `CORS_ALLOWED_ORIGINS`).

Para acceder desde el teléfono:
1. Asegurate de estar en la misma red WiFi.
2. Abrí `http://192.168.100.12:5173` (o la IP de tu PC).
3. El proxy de Vite redirige `/api` al backend en `:8000`.

---

## Solución de Problemas

### 401 al hacer peticiones
- El token expira en 1 hora. El interceptor intenta refrescarlo automáticamente.
- Si el refresh falla, redirige al login.
- Verificá que `access_token` existe en `localStorage`.

### Error CORS
- Verificá que `CORS_ALLOWED_ORIGINS` en `.env` incluya el origen del frontend.
- Si usás `--port 5174`, agregá `http://localhost:5174`.

### Error 403 en Admin
- Solo usuarios con `is_staff=True` pueden acceder.
- Usá `python manage.py createsuperuser`.

### No aparecen plantillas activas
- Ejecutá `python manage.py seed_templates` y marcá `is_active=True`.
- O desde Admin Panel → "Plantillas" → activar.

### Las imágenes no se muestran en el PDF
- El valor debe comenzar con `data:image/...`.
- Tamaño máximo: 5MB raw base64, 7cm de alto en el PDF.
- Si hay error, se muestra "(Error al cargar imagen)".

### npm run dev no funciona
- Eliminá `node_modules` y `package-lock.json`, luego `npm install`.

### Error `reportlab` not found
- Ejecutá `pip install reportlab` en el entorno virtual del backend.

---

## Comandos Rápidos

```bash
# Backend
cd report-system/backend
venv\Scripts\activate        # Windows
python manage.py runserver

# Seed de plantillas de ejemplo
python manage.py seed_templates

# Frontend (desarrollo local)
cd report-system/frontend
npm run dev

# Frontend (accesible desde la red)
npm run dev

# Construcción para producción
npm run build
```
