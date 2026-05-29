# ReportManager — Sistema de Gestión de Reportes

Aplicación full-stack para generar, gestionar y visualizar informes de proyectos con autenticación JWT, panel de administración y generación de PDF. Soporta informes **tradicionales** (formulario fijo de 20 campos) e informes **dinámicos** basados en plantillas creadas por el admin (campos configurables: texto, número, fecha, email, select, image).

- **Backend**: Django 4 + Django REST Framework + SimpleJWT
- **Frontend**: React 18 + Vite + Tailwind CSS 3
- **Base de datos**: SQLite3 (dev) / PostgreSQL (producción)
- **Diseño**: Obsidian Flux (Stitch design system), modo oscuro, glass-morphism
- **PDF**: ReportLab (profesional, con encabezados, imágenes, páginas numeradas)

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
   - [Reportes Tradicionales](#reportes-api-apireports)
   - [Admin Reportes Tradicionales](#admin-reportes-apiadminreports)
   - [Plantillas](#plantillas-apitemplates)
   - [Admin Plantillas](#admin-plantillas-apiadmintemplates)
   - [Reportes Dinámicos](#reportes-dinámicos-apidynamic-reports)
   - [Admin Reportes Dinámicos](#admin-reportes-dinámicos-apiadmindynamic-reports)
6. [Modelos de Datos](#modelos-de-datos)
   - [Report](#model-report)
   - [ReportTemplate](#model-reporttemplate)
   - [DynamicReport](#model-dynamicreport)
7. [Sistema de Plantillas](#sistema-de-plantillas)
8. [Componentes Frontend](#componentes-frontend)
   - [App.jsx](#appjsx--router-principal)
   - [Login.jsx](#loginjsx)
   - [Dashboard.jsx](#dashboardjsx)
   - [ReportForm.jsx](#reportformjsx)
   - [ReportDetail.jsx](#reportdetailjsx)
   - [AdminPanel.jsx](#adminpaneljsx)
9. [Generación de PDF](#generación-de-pdf)
   - [PDF Tradicional](#pdf-tradicional)
   - [PDF Dinámico](#pdf-dinámico-con-imágenes)
10. [Diseño y Tema](#diseño-y-tema)
11. [Script Independiente (Prototipo)](#script-independiente-mainpy)
12. [Solución de Problemas](#solución-de-problemas)
13. [Comandos Rápidos](#comandos-rápidos)

---

## Estructura del Proyecto

```
documentadortea/
│
├── main.py                          # Script prototipo CLI (genera PDF por terminal)
│
└── report-system/                   # Aplicación principal
    ├── README.md
    │
    ├── backend/                     # Django REST Framework
    │   ├── .env                     # Variables de entorno
    │   ├── manage.py                # Entrypoint de Django
    │   ├── requirements.txt         # Dependencias Python
    │   ├── db.sqlite3               # Base de datos SQLite (dev)
    │   ├── report_system/           # Configuración del proyecto Django
    │   │   ├── settings.py          # Settings (DB, CORS, JWT, etc.)
    │   │   ├── urls.py              # URLs raíz
    │   │   └── wsgi.py              # WSGI
    │   └── reports/                 # App principal
    │       ├── models.py            # Modelos: Report, ReportTemplate, DynamicReport
    │       ├── serializers.py       # Serializers DRF (incluye DynamicReportSerializer)
    │       ├── auth_serializers.py  # Serializer JWT personalizado (login con username o email)
    │       ├── views.py             # ViewSets + generación PDF (tradicional y dinámico)
    │       ├── urls.py              # Rutas API (router + admin_router)
    │       ├── admin.py             # Config Django Admin
    │       └── management/
    │           └── commands/
    │               └── seed_templates.py  # Comando para crear plantillas de ejemplo
    │
    └── frontend/                    # React + Vite
        ├── index.html               # HTML entry point
        ├── vite.config.js           # Dev server + proxy /api
        ├── tailwind.config.js       # Tema completo (colores, fuentes, espaciado)
        ├── postcss.config.js
        ├── package.json
        └── src/
            ├── main.jsx             # Entrypoint React
            ├── App.jsx              # Router + guards de autenticación
            ├── api.js               # Cliente Axios (JWT interceptor + refresh automático)
            ├── index.css            # Tailwind + estilos globales (glassmorphism, scrollbar)
            └── components/
                ├── Login.jsx         # Login/Registro con animación
                ├── Dashboard.jsx     # Lista fusionada de reportes (tradicionales + dinámicos)
                ├── ReportForm.jsx    # Formulario: selección de plantilla o tradicional 3-pasos
                ├── ReportDetail.jsx  # Vista detalle para ambos tipos de reporte
                └── AdminPanel.jsx    # Panel de administración (3 tabs: Reportes, Plantillas, Respuestas)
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
reportlab>=4.0                    # Generación de PDF (no incluido en requirements.txt actual, instalar manualmente)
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
pip install reportlab              # Necesario para PDF

# Configurar variables de entorno (opcional)
# Editar .env o crear desde cero:
# DEBUG=True
# DJANGO_SECRET_KEY=your-secret-key
# ALLOWED_HOSTS=localhost,127.0.0.1
# DB_ENGINE=sqlite3              # o "postgresql"
# CORS_ALLOWED_ORIGINS=http://localhost:5173,http://localhost:5174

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

Para probar desde un teléfono en la misma red:
```bash
npx vite --port 5174 --host
```
Luego acceder desde el teléfono a `http://{IP_DEL_PC}:5174`.

### Seed de Plantillas de Ejemplo

El proyecto incluye un comando de gestión que crea 3 plantillas predefinidas:

```bash
cd backend
python manage.py seed_templates
```

Las plantillas creadas son:

| Plantilla | Campos | Descripción |
|---|---|---|---|
| **Informe Completo de Mascota** | `cantidad_mascotas` (número) + `mascotas` (repeat_group con 8 sub-campos) | Registro de una o varias mascotas — la cantidad numérica controla cuántas instancias del grupo se renderizan |
| **Mantenimiento de Antenas** | 9 campos (texto, select, número, date, image, textarea) | Reporte técnico de inspección y mantenimiento de antenas de telecomunicaciones |
| **Reporte de Funciones Semanal** | 12 campos (texto, textarea, image) | Reporte semanal de actividades laborales con desglose por día, logros y objetivos |

El comando busca automáticamente un usuario superuser o staff para asignarlo como `created_by`. Las plantillas se crean con `is_active=True` para que estén disponibles inmediatamente.

---

## Autenticación

El sistema usa **JWT (JSON Web Tokens)** con `djangorestframework-simplejwt`.

### Flujo

1. **Login**: `POST /api/auth/login/` — acepta username o email (serializer personalizado `CustomTokenObtainPairSerializer`).
2. **Respuesta**: devuelve `{ access, refresh, user }` donde `user` contiene `{ id, username, email, first_name, last_name, is_staff }`.
3. **Almacenamiento**: el frontend guarda `access_token`, `refresh_token` e `is_staff` en `localStorage`.
4. **Peticiones autenticadas**: el interceptor de Axios agrega `Authorization: Bearer {access_token}` a cada request.
5. **Refresh automático**: si una petición responde 401, el interceptor intenta `POST /api/auth/refresh/` con el `refresh_token`. Si falla, redirige a `/login`.
6. **Cierre de sesión**: se eliminan los tokens de `localStorage` y se redirige a `/login`.

### Guards de rutas

En `App.jsx`:
- Si no hay `access_token` → redirige a `/login`.
- Si hay token y está en `/login` → redirige a `/dashboard`.
- Las rutas `/admin/*` requieren `is_staff === 'true'`.

### Endpoints de autenticación

| Método | Endpoint | Auth | Descripción |
|---|---|---|---|
| POST | `/api/auth/login/` | Público | Login con username o email |
| POST | `/api/auth/register/` | Público | Registro de nuevo usuario |
| POST | `/api/auth/refresh/` | Público | Refrescar token expirado |
| GET | `/api/auth/me/` | Bearer JWT | Obtener datos del usuario autenticado |

---

## API Endpoints

### Reportes (`/api/reports/`)

Requiere `IsAuthenticated`. Cada usuario ve SOLO sus propios reportes (`filter(user=request.user)`).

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
| GET | `/api/admin/reports/` | Listar todos los reportes |
| GET | `/api/admin/reports/{id}/` | Ver detalle |
| GET | `/api/admin/reports/{id}/pdf/` | Descargar PDF tradicional |

### Plantillas (`/api/templates/`)

Requiere `IsAuthenticated`. Lista solo las plantillas activas (visibles para usuarios normales).

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/templates/` | Listar plantillas activas |

### Admin Plantillas (`/api/admin/templates/`)

Requiere `IsAuthenticated` + `IsStaffUser`. CRUD completo de plantillas.

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/admin/templates/` | Listar todas las plantillas |
| POST | `/api/admin/templates/` | Crear plantilla |
| GET | `/api/admin/templates/{id}/` | Ver detalle |
| PUT | `/api/admin/templates/{id}/` | Actualizar plantilla |
| DELETE | `/api/admin/templates/{id}/` | Eliminar plantilla |

### Reportes Dinámicos (`/api/dynamic-reports/`)

Requiere `IsAuthenticated`. Cada usuario ve SOLO sus propios reportes dinámicos.

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/dynamic-reports/` | Listar mis reportes dinámicos |
| POST | `/api/dynamic-reports/` | Crear reporte dinámico (body: `{ template: id, data: {...} }`) |
| GET | `/api/dynamic-reports/{id}/` | Ver detalle |
| DELETE | `/api/dynamic-reports/{id}/` | Eliminar |
| GET | `/api/dynamic-reports/{id}/pdf/` | Descargar PDF dinámico |

### Admin Reportes Dinámicos (`/api/admin/dynamic-reports/`)

Requiere `IsAuthenticated` + `IsStaffUser`. Ve TODOS los reportes dinámicos (GET + DELETE).

| Método | Endpoint | Descripción |
|---|---|---|
| GET | `/api/admin/dynamic-reports/` | Listar todos los reportes dinámicos |
| GET | `/api/admin/dynamic-reports/{id}/` | Ver detalle |
| DELETE | `/api/admin/dynamic-reports/{id}/` | Eliminar |
| GET | `/api/admin/dynamic-reports/{id}/pdf/` | Descargar PDF dinámico |

---

## Modelos de Datos

### Model `Report`

Reporte tradicional con estructura fija. Definido en `reports/models.py`.

| Campo | Tipo | Descripción |
|---|---|---|
| `user` | FK → User | Creador del reporte (nullable, se asigna automáticamente) |
| `nombre_proyecto` | CharField(200) | Nombre del proyecto |
| `responsable` | CharField(100) | Persona responsable |
| `equipo` | TextField | Miembros del equipo (separados por coma) |
| `cliente` | CharField(100) | Cliente o área |
| `fecha_inicio` | DateField | Fecha de inicio |
| `fecha_fin` | DateField | Fecha de fin |
| `descripcion` | TextField | Descripción del proyecto |
| `objetivo_general` | TextField | Objetivo general |
| `objetivos_esp` | TextField | Objetivos específicos (separados por ;) |
| `estado` | CharField(20) | `planificacion`, `en_curso`, `completado`, `en_pausa` |
| `porcentaje` | IntegerField(0-100) | Porcentaje de avance |
| `logros` | TextField | Logros alcanzados |
| `pendientes` | TextField | Tareas pendientes |
| `riesgos` | TextField | Riesgos identificados |
| `mitigacion` | TextField | Plan de mitigación |
| `presupuesto` | DecimalField(12,2) | Presupuesto total |
| `presupuesto_usado` | DecimalField(12,2) | Presupuesto utilizado |
| `recursos_extra` | TextField | Recursos adicionales |
| `conclusion` | TextField | Conclusión |
| `proximos_pasos` | TextField | Próximos pasos (separados por ;) |
| `comentarios` | TextField (blank) | Comentarios adicionales |
| `creado_en` | DateTimeField (auto) | Fecha de creación |
| `actualizado_en` | DateTimeField (auto) | Fecha de actualización |

Ordenamiento: `-creado_en` (más reciente primero).

### Model `ReportTemplate`

Plantilla para reportes dinámicos. Los campos se definen como JSON.

| Campo | Tipo | Descripción |
|---|---|---|
| `name` | CharField(200) | Nombre de la plantilla |
| `description` | TextField (blank) | Descripción opcional |
| `fields` | JSONField | Lista de definiciones de campos (ver más abajo) |
| `is_active` | BooleanField(default=False) | Si está activa, los usuarios pueden usarla |
| `created_by` | FK → User (nullable) | Admin que creó la plantilla |
| `created_at` | DateTimeField (auto) | Fecha de creación |
| `updated_at` | DateTimeField (auto) | Fecha de actualización |

**Estructura de `fields`** (JSON Array):

```json
[
  {
    "key": "nombre_mascota",
    "label": "Nombre de la mascota",
    "type": "text",
    "required": true,
    "order": 1,
    "placeholder": "Opcional",
    "options": []  // Solo para type=select
  },
  {
    "key": "foto",
    "label": "Foto de la mascota",
    "type": "image",
    "required": false,
    "order": 7
  }
]
```

**Tipos de campo soportados**: `text`, `textarea`, `number`, `date`, `email`, `select`, `image`, `repeat_group`.

**Campo `repeat_group`**: Permite que un grupo de sub-campos se repita N veces según el valor de un campo numérico. Por ejemplo, un campo `cantidad_mascotas=3` hará que el grupo `mascotas` se renderice 3 veces. Configuración en el template:
- `repeat_count_field`: key del campo numérico que define la cantidad.
- `repeat_fields`: array de definiciones de sub-campos (mismos tipos, sin anidar repeat_group).

Los datos se almacenan con claves compuestas: `{groupKey}_{índice}_{subFieldKey}` (ej: `mascotas_0_nombre`, `mascotas_1_foto`).

### Model `DynamicReport`

Respuesta de usuario a una plantilla.

| Campo | Tipo | Descripción |
|---|---|---|
| `template` | FK → ReportTemplate | Plantilla usada (on_delete=CASCADE) |
| `user` | FK → User | Usuario que completó el reporte |
| `data` | JSONField | Datos del reporte como key-value según los fields del template |
| `created_at` | DateTimeField (auto) | Fecha de creación |
| `updated_at` | DateTimeField (auto) | Fecha de actualización |

El campo `data` contiene un objeto JSON donde las claves son los `key` de los fields del template:

```json
{
  "nombre_mascota": "Firulais",
  "especie": "Perro",
  "raza": "Labrador",
  "edad": 5,
  "peso": 25.5,
  "sexo": "Macho",
  "foto": "data:image/png;base64,iVBORw0KGgo...",
  "vacunas_al_dia": "Sí",
  "fecha_revision": "2025-12-01",
  "observaciones": "Buena salud general"
}
```

Las imágenes se almacenan como base64 con el prefijo `data:image/...`.

---

## Sistema de Plantillas

### Ciclo de vida

1. **Admin crea una plantilla** en el Panel Admin → "Plantillas" → "Nueva Plantilla"
   - Define nombre, descripción, y agrega campos con su tipo, label, orden, si es requerido, y opciones (para select)
   - Para campos `repeat_group`, agrega sub-campos visualmente (sin escribir JSON manual)
   - Marca "Habilitar plantilla para usuarios" (`is_active=true`)
2. **Usuario ve las plantillas activas** en `/report/create` (paso 0 de ReportForm)
   - Se muestran como tarjetas seleccionables
3. **Usuario completa la plantilla** → llena los campos definidos
   - Los campos `type=image` usan un file picker y convierten a base64 mediante `FileReader.readAsDataURL()`
   - Los campos `type=repeat_group` se expanden dinámicamente: si el campo numérico vinculado vale 3, aparecen 3 instancias del grupo
4. **Usuario envía** → `POST /api/dynamic-reports/` con `{ template: id, data: {...} }`
   - `DynamicReport.user` se asigna automáticamente desde `request.user`
5. **Reporte dinámico aparece** en Dashboard y Admin Panel
   - En Dashboard se fusiona con los reportes tradicionales en una misma tabla
   - En Admin Panel se muestra en los tabs "Reportes" (fusionado) y "Respuestas" (solo dinámicos)

### Reglas de activación

- **Sin plantillas activas**: No aparecen botones "Nuevo Informe" en Dashboard, sidebar, FAB. ReportForm muestra mensaje "No hay plantillas activas disponibles".
- **Admin toggles**: Puede activar/desactivar plantillas desde el Panel Admin sin perder los datos ya enviados.

---

## Componentes Frontend

### `App.jsx` — Router Principal

Define todas las rutas y aplica los guards de autenticación:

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
| `/` | Redirección | — |
| `*` | Redirección | — |

### `Login.jsx`

- Login y registro en un mismo componente con animación de transición (opacity + scale).
- Login acepta username o email (backend lo resuelve con `CustomTokenObtainPairSerializer`).
- Registro: nombre, apellido, usuario, email, contraseña, confirmación, términos y condiciones.
- Auto-login post-registro.
- Efecto parallax en blobs de fondo (detecta `mousemove`).
- Testimonial decorativo en desktop (pantalla grande, `lg:block`).
- Botones sociales decorativos (Google, SSO — no funcionales).

### `Dashboard.jsx`

Componente principal del usuario autenticado. Muestra **Mis Informes**.

**Funcionalidades**:
- `fetchReports()`: Llama en paralelo a:
  - Staff → `adminAPI.list()` y `dynamicReportsAPI.adminList()` (ve todos los reportes)
  - Usuario normal → `reportsAPI.list()` y `dynamicReportsAPI.list()` (ve solo los suyos)
  - Ambos → `templatesAPI.listActive()` (para saber si mostrar botón "Nuevo Informe")
- **Fusión en `allItems`**: Combina arrays de `reports` (tradicionales) y `dynamicReports` (dinámicos) con un discriminante `_type: 'traditional' | 'dynamic'`.
- **Ordenamiento**: Selector de orden (reciente, antiguo, A-Z, Z-A).
- **Selección múltiple**: Checkboxes + "Descargar seleccionados" lote de PDFs.
- **Acciones por fila**: Ver detalle, Descargar PDF, Eliminar.
- **Estadísticas**: 4 tarjetas (Total, Enviados, Borradores, Plantillas).
- **Responsive**: Sidebar en desktop, menú de avatar en mobile, FAB flotante para nuevo reporte.

### `ReportForm.jsx`

Formulario inteligente con 3 modos:

1. **Paso 0 — Selección de tipo**: Muestra plantillas activas como tarjetas seleccionables. Si no hay activas, muestra mensaje informativo.
2. **Si elige plantilla**: Muestra formulario dinámico de 1 solo paso con todos los campos de la plantilla (ordenados por `field.order`).
3. **Si elige "tradicional"**: Formulario de 3 pasos (detalles, configuración, formato) con barra de progreso.

**Manejo de imágenes**: El campo `type=image` usa un `<input type="file" accept="image/*">` que convierte la imagen a base64 con `FileReader.readAsDataURL()` y la almacena en `dynamicData[key]`. Muestra preview con opción de eliminar.

**Grupos repetibles (`repeat_group`)**: Cuando un campo es de tipo `repeat_group`, el formulario lee el valor del campo numérico indicado en `repeat_count_field` y renderiza esa cantidad de instancias. Cada instancia tiene un prefijo de key compuesto (`{groupKey}_{i}_`) que evita colisiones. El renderizado es recursivo y soporta todos los tipos de sub-campo (texto, imagen, select, etc.).

### `ReportDetail.jsx`

Vista de detalle unificada para reportes tradicionales y dinámicos:

- **Detección automática**: Lee `?type=dynamic` de la URL para determinar el tipo.
- **Admin vs User**: Si la URL empieza con `/admin`, usa la API de admin.
- **Reporte dinámico**: Renderiza `Object.entries(report.data)` en una grilla. Si el valor empieza con `data:image`, renderiza `<img>`.
- **Reporte tradicional**: Renderiza los campos fijos definidos en `LABELS`, con campos largos ocupando 2 columnas.
- **PDF Download**: Usa el endpoint correspondiente según tipo y admin/user.

### `AdminPanel.jsx`

Panel de administración con 3 tabs:

**Tab "Reportes"**:
- Lista fusionada de reportes tradicionales + dinámicos (idéntica al Dashboard pero con datos de admin).
- Filtros: creado por (username), estado, fecha.
- Selección múltiple, descarga lote, PDF individual.
- Los reportes dinámicos se marcan como "Completado" siempre.

**Tab "Plantillas"**:
- CRUD de plantillas (crear, editar, activar/desactivar, eliminar).
- Modal de formulario con campos dinámicos (agregar/quitar, reordenar, configurar tipo y opciones).
- **Editor visual de grupos repetibles**: los campos `repeat_group` muestran una lista de sub-campos con la misma interfaz que los campos principales (label, tipo, opciones para select, requerido, reordenar), sin necesidad de escribir JSON manualmente.
- Toggle de activación sin recargar página.

**Tab "Respuestas"**:
- `DynamicReportsView` subcomponente. Lista simple de todos los reportes dinámicos con plantilla, usuario, fecha y acción "ver".

---

## Generación de PDF

### PDF Tradicional

Generado por `generate_report_pdf(report)` en `reports/views.py` usando **ReportLab**.

Incluye:
- Encabezado con nombre del proyecto, responsable, fechas.
- Campos: equipo, cliente, estado, descripción, objetivos, logros, pendientes, riesgos, mitigación, presupuesto, conclusión, próximos pasos.
- Wrap de texto largo con `_wrap()`.

### PDF Dinámico (con imágenes)

Generado por `generate_dynamic_report_pdf(report)` en `reports/views.py`. Es un sistema más profesional que el tradicional:

**Características**:
- **Encabezado**: Barra teal (`PRIMARY = HexColor('#2dd4bf')`) con título "REPORTE", fecha de generación y línea separadora.
- **Metadatos**: Plantilla, usuario, email, fecha de creación.
- **Campos dinámicos**: Itera sobre los `fields` del template y renderiza cada campo con su label en mayúsculas.
- **Grupos repetibles**: Los campos `repeat_group` renderizan sus sub-campos indexados (`{key}_{i}_{subkey}`) para cada instancia del grupo, con separación visual entre instancias.
- **Soporte de imágenes**: Detecta valores que empiezan con `data:image`, decodifica base64, escala a max 8cm de alto manteniendo aspecto, y dibuja con `drawImage()`. Si falla, muestra "(Error al cargar imagen)".
- **Paginación automática**: La función `check_page()` detecta cuando `y` llega a 4cm del borde inferior, dibuja footer, crea nueva página (`showPage()`), redibuja el encabezado.
- **Footer**: Fecha de generación a la izquierda, número de página a la derecha, línea separadora.
- **Word-wrap**: `_wrap_pdf()` divide líneas largas según el ancho disponible.

---

## Diseño y Tema

El diseño sigue el sistema **Obsidian Flux** generado desde Stitch, con modo oscuro nativo.

### Colores

| Token | Hex | Uso |
|---|---|---|
| `primary` | `#57f1db` | Acentos, texto activo |
| `primary-container` | `#2dd4bf` | Botones, backgrounds |
| `secondary-container` | `#0566d9` | Backgrounds secundarios |
| `background` | `#131313` | Fondo principal |
| `surface` | `#131313` | Superficies |
| `surface-container` | `#201f1f` | Cards, headers |
| `on-surface` | `#e5e2e1` | Texto principal |
| `on-surface-variant` | `#bacac5` | Texto secundario |
| `error` | `#ffb4ab` | Errores |
| `outline-variant` | `#3c4a46` | Bordes |

### Tipografía

| Rol | Fuente | Pesos |
|---|---|---|
| Headlines | Hanken Grotesk | 500, 600, 700 |
| Body | Hanken Grotesk | 400 |
| Labels | JetBrains Mono | 500 |

### Tamaños de fuente

| Token | Desktop | Mobile |
|---|---|---|
| `display-lg` | 48px | 28px |
| `headline-lg` | 32px | 22px |
| `headline-md` | 24px | 18px |
| `body-lg` | 18px | 16px |
| `body-md` | 16px | 14px |
| `body-sm` | 14px | 12px |
| `label-md` | 12px | 10px |

### Responsive

- Breakpoint: `md` = 768px.
- Mobile-first: los estilos base son para móvil, las clases `md:` restauran el tamaño de escritorio.
- Las tablas usan scroll horizontal y columnas ocultas en móvil.
- El sidebar de navegación se oculta en móvil; el menú del avatar da acceso a todas las opciones.
- Componentes `glass-card` con fondo semi-transparente y blur.

---

## Script Independiente (`main.py`)

En la raíz del repositorio hay un script `main.py` que fue el prototipo original. Es un generador de PDF por terminal que:

1. Pregunta 19 datos al usuario en 6 secciones.
2. Genera un PDF profesional con ReportLab.
3. No requiere Django ni React — es totalmente independiente.

---

## Solución de Problemas

### La app se ve mal en el teléfono
- Asegurate de acceder con `--host` para que Vite sirva en la red local.
- El viewport meta tag ya está configurado en `index.html`.
- Si ves espacios vacíos, es porque el contenido no llena la pantalla — el layout usa `min-h-screen`.

### Error CORS
- Verificá que `CORS_ALLOWED_ORIGINS` en el `.env` incluya el origen del frontend.
- Si usás `--port 5174`, agregá `http://localhost:5174` a la lista.

### Error 401 al hacer peticiones
- El token puede haber expirado (1 hora). El interceptor intenta refrescarlo automáticamente.
- Si el refresh falla, redirige al login. Iniciá sesión de nuevo.
- Verificá que `access_token` existe en `localStorage`.

### Error 403 en Admin
- Solo usuarios con `is_staff=True` pueden acceder.
- Usá `python manage.py createsuperuser` y marcá "is staff" en el admin de Django.

### El Dashboard se queda en negro al cargar
- Es un error de JavaScript. Abrí las DevTools (F12) → Console para ver el error.
- Errores comunes: temporal dead zone (variable usada antes de `const`), API timeout, Promise.all sin catch.
- Verificá que el backend esté corriendo.

### No aparecen reportes dinámicos en el Dashboard
- Si sos staff, el Dashboard ahora usa `dynamicReportsAPI.adminList()` para mostrar TODOS los reportes.
- Si no sos staff, verificá que los reportes tengan tu `user` asignado (se asigna automáticamente al crearlos).
- Verificá que la API `GET /api/dynamic-reports/` devuelva datos (probar con curl/Postman).

### Las imágenes no se muestran en el PDF
- Asegurate de que el valor comience con `data:image/...` (incluye el prefijo).
- El tamaño máximo en el PDF es 8cm de alto.
- Si hay error, se muestra "(Error al cargar imagen)" en el PDF.

### npm run dev no funciona
- Eliminá `node_modules` y `package-lock.json`, luego ejecutá `npm install` de nuevo.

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
npx vite --port 5174 --host

# Construcción para producción
npm run build
```
