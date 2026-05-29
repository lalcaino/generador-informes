# Guía de Estudio: ReportManager

## Arquitectura General

ReportManager es una aplicación **full-stack** de gestión de reportes con dos subsistemas de informes:

1. **Reportes Tradicionales** — formulario fijo de 20 campos (proyecto, fechas, equipo, presupuesto, etc.)
2. **Reportes Dinámicos** — formularios generados a partir de plantillas JSON creadas por administradores

```
Usuario → Frontend React → Axios (JWT) → API Django REST → SQLite/PostgreSQL
                                              ↓
                                        ReportLab → PDF
```

### Stack Tecnológico

| Capa | Tecnología | Versión |
|------|-----------|---------|
| Backend | Django + DRF | 4.2+ |
| Auth | SimpleJWT | 5.3+ |
| PDF | ReportLab | 4.0+ |
| Frontend | React | 18 |
| Build | Vite | 5 |
| CSS | Tailwind CSS | 3 |
| HTTP | Axios | 1.6 |
| Routing | React Router | 6 |
| DB (dev) | SQLite3 | — |
| DB (prod) | PostgreSQL | — |

---

## 1. Backend: Django REST Framework

### 1.1. Models (`reports/models.py`)

Tres modelos principales:

#### Report (Reporte Tradicional)

```
Report
├── user: FK → User (nullable)     ← se asigna automáticamente
├── nombre_proyecto: CharField(200)
├── responsable: CharField(100)
├── equipo: TextField               ← "Juan, María, Pedro"
├── cliente: CharField(100)
├── fecha_inicio: DateField
├── fecha_fin: DateField
├── descripcion: TextField
├── objetivo_general: TextField
├── objetivos_esp: TextField        ← separados por ;
├── estado: CharField(20)           ← planificacion|en_curso|completado|en_pausa
├── porcentaje: IntegerField(0-100)
├── logros: TextField
├── pendientes: TextField
├── riesgos: TextField
├── mitigacion: TextField
├── presupuesto: DecimalField(12,2)
├── presupuesto_usado: DecimalField(12,2)
├── recursos_extra: TextField
├── conclusion: TextField
├── proximos_pasos: TextField       ← separados por ;
├── comentarios: TextField (blank)
├── creado_en: DateTimeField (auto)
└── actualizado_en: DateTimeField (auto)
```

**Patrón clave**: El método `perform_create` en el ViewSet asigna `user=self.request.user`, por lo que el usuario no puede falsear la autoría. El `__str__` retorna `nombre_proyecto`. El `Meta.ordering` es `-creado_en`.

#### ReportTemplate (Plantilla)

```
ReportTemplate
├── name: CharField(200)
├── description: TextField (blank)
├── fields: JSONField              ← definición de campos del formulario
├── is_active: BooleanField        ← solo usuarios ven activas
├── created_by: FK → User (nullable)
├── created_at: DateTimeField
└── updated_at: DateTimeField
```

**Estructura de `fields`** (JSON):

```json
[
  {
    "key": "nombre_mascota",       // identificador interno
    "label": "Nombre de la mascota", // etiqueta visible
    "type": "text",                // text|textarea|number|date|email|select|image|repeat_group
    "required": true,
    "order": 1,
    "placeholder": "Escribe aquí",
    "options": []                  // solo para type=select
  },
  {
    "key": "mascotas",
    "label": "Mascotas",
    "type": "repeat_group",
    "repeat_count_field": "cantidad_mascotas",  // key del campo numérico que controla las repeticiones
    "repeat_fields": [                          // definición de sub-campos (mismos tipos, sin repeat_group anidado)
      { "key": "nombre", "label": "Nombre", "type": "text", "required": true },
      { "key": "foto", "label": "Foto", "type": "image" }
    ]
  }
]
```

**Tipos**: `text`, `textarea`, `number`, `date`, `email`, `select`, `image`, `repeat_group`.

**`repeat_group`**: Permite que un conjunto de sub-campos se repita N veces controlado por un campo numérico. Los datos se almacenan con claves compuestas `{groupKey}_{índice}_{subFieldKey}` (ej: `mascotas_0_nombre`, `mascotas_1_foto`).

**Patrón clave**: El JSON es flexible — el frontend itera sobre `fields` para renderizar el formulario y sobre `data` para mostrar los valores. No hay validación de schema en el backend más allá de que sea JSON válido.

#### DynamicReport (Respuesta de Plantilla)

```
DynamicReport
├── template: FK → ReportTemplate  ← on_delete=CASCADE (si se borra la plantilla, se borran las respuestas)
├── user: FK → User
├── data: JSONField                ← {"key": "value", ...}
├── created_at: DateTimeField
└── updated_at: DateTimeField
```

**Ejemplo de `data`**:

```json
{
  "nombre_mascota": "Firulais",
  "especie": "Perro",
  "raza": "Labrador",
  "edad": 5,
  "foto": "data:image/png;base64,iVBORw0KGgo..."
}
```

**Regla de borrado**: `on_delete=CASCADE` en la FK a Template. Si un admin elimina una plantilla, **todas las respuestas asociadas se eliminan también**. Para conservar datos, el admin debe desactivar la plantilla (`is_active=False`) en lugar de borrarla.

---

### 1.2. Serializers (`reports/serializers.py`)

```
UserSerializer:           id, username, email, first_name, last_name, is_staff
AdminReportSerializer:    todos los campos + username (SerializerMethodField)
RegisterSerializer:       username, email, password, password2, first_name, last_name
ReportSerializer:         todos los campos (read_only: creado_en, actualizado_en, user)
ReportTemplateSerializer: todos los campos (read_only: created_by, created_at, updated_at)
DynamicReportSerializer:  todos los campos + template_name (source) + username (source)
                          (read_only: user, created_at, updated_at)
```

**Patrón `SerializerMethodField`**: `AdminReportSerializer.get_username()` retorna `obj.user.username` si existe, o `'—'` si es null. Esto permite mostrar el creador en las tablas del admin sin necesidad de un join separado.

**Patrón `source`**: En `DynamicReportSerializer`, `template_name = CharField(source='template.name')` extrae el nombre de la plantilla relacionada sin necesidad de método separado.

---

### 1.3. Views (`reports/views.py`)

Jerarquía de permisos:

```
AllowAny
  └── RegisterView
  └── CustomTokenObtainPairView

IsAuthenticated
  ├── UserDetailView
  ├── ReportViewSet (ModelViewSet)       ← filter(user=request.user)
  ├── ActiveTemplateListView             ← filter(is_active=True)
  └── DynamicReportUserViewSet (ModelViewSet) ← filter(user=request.user)

IsAuthenticated + IsStaffUser
  ├── AdminReportViewSet (ReadOnlyModelViewSet)
  ├── TemplateViewSet (ModelViewSet)
  └── DynamicReportAdminViewSet (ModelViewSet, solo GET+DELETE)
```

#### ReportViewSet (usuario normal)

```python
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
```

- **ModelViewSet**: provee GET, POST, PUT, PATCH, DELETE automáticamente.
- **Custom action `pdf`**: decorador `@action(detail=True, methods=['get'])` agrega una ruta `/{id}/pdf/` que no existe en el router estándar. `self.get_object()` obtiene el reporte y pasa a la función de generación.

#### DynamicReportUserViewSet

```python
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
```

Idéntico patrón al ReportViewSet, pero para reportes dinámicos. La acción `pdf` llama a `generate_dynamic_report_pdf` en lugar de la función tradicional.

#### DynamicReportAdminViewSet

```python
class DynamicReportAdminViewSet(viewsets.ModelViewSet):
    queryset = DynamicReport.objects.all()
    serializer_class = DynamicReportSerializer
    permission_classes = (permissions.IsAuthenticated, IsStaffUser)
    http_method_names = ['get', 'delete', 'head', 'options']
```

**`http_method_names`**: Restringe los métodos HTTP permitidos. Solo GET, DELETE, HEAD, OPTIONS — no PUT/PATCH porque los admins no editan respuestas de usuarios.

#### Custom Permission: IsStaffUser

```python
class IsStaffUser(permissions.BasePermission):
    def has_permission(self, request, view):
        return request.user and request.user.is_staff
```

Permiso simple que verifica `is_staff` en el modelo User de Django.

---

### 1.4. URLs (`reports/urls.py`)

Dos routers separados:

- **router** (base): endpoints de usuario normal → `/api/reports/`, `/api/dynamic-reports/`
- **admin_router**: endpoints de staff → `/api/admin/reports/`, `/api/admin/templates/`, `/api/admin/dynamic-reports/`

```python
router = DefaultRouter()
router.register(r'reports', ReportViewSet, basename='report')
router.register(r'dynamic-reports', DynamicReportUserViewSet, basename='dynamic-report')

admin_router = DefaultRouter()
admin_router.register(r'reports', AdminReportViewSet, basename='admin-report')
admin_router.register(r'templates', TemplateViewSet, basename='admin-template')
admin_router.register(r'dynamic-reports', DynamicReportAdminViewSet, basename='admin-dynamic-report')
```

**Rutas resultantes**:
```
/api/reports/                  → ReportViewSet
/api/reports/{id}/pdf/         → ReportViewSet.pdf (action)
/api/dynamic-reports/          → DynamicReportUserViewSet
/api/dynamic-reports/{id}/pdf/ → DynamicReportUserViewSet.pdf
/api/admin/reports/            → AdminReportViewSet
/api/admin/templates/          → TemplateViewSet
/api/admin/dynamic-reports/    → DynamicReportAdminViewSet
/api/auth/login/               → CustomTokenObtainPairView
/api/auth/register/            → RegisterView
/api/auth/refresh/             → TokenRefreshView
/api/auth/me/                  → UserDetailView
/api/templates/                → ActiveTemplateListView (solo activas)
```

---

### 1.5. Autenticación Personalizada (`auth_serializers.py`)

`CustomTokenObtainPairSerializer` extiende el TokenObtainPairSerializer de SimpleJWT para aceptar **username o email**:

```python
class CustomTokenObtainPairSerializer(TokenObtainPairSerializer):
    def validate(self, attrs):
        credentials = {
            'username': '',
            'password': attrs.get('password'),
        }
        user = User.objects.filter(email=attrs.get('username')).first()
        if user:
            credentials['username'] = user.username
        else:
            credentials['username'] = attrs.get('username')
        return super().validate(credentials)
```

Además, sobreescribe `get_token` para incluir `user` en la respuesta:

```python
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)
        token['user'] = UserSerializer(user).data
        return token
```

**Flujo**: Frontend llama a `POST /api/auth/login/` con `{ username: "admin@email.com", password: "..." }` → backend busca por email → si encuentra, usa el username real → si no, trata el input como username directamente.

---

## 2. PDF Generation (ReportLab)

### 2.1. PDF Tradicional: `generate_report_pdf()`

```python
def generate_report_pdf(report):
    buf = io.BytesIO()
    doc = canvas.Canvas(buf, pagesize=A4)
    width, height = A4
    y = height - 2 * cm
    ...
```

- Canvas básico sobre un buffer `BytesIO`.
- Renderiza el título y líneas de texto con `doc.drawString()`.
- Manejo de salto de página: si `y < 3 * cm`, llama a `doc.showPage()` y reinicia `y = height - 2 * cm`.
- Word-wrap manual: `_wrap(text, doc, x, max_width)` divide texto en líneas según el ancho disponible usando `doc.stringWidth()`.

**Limitación**: No tiene encabezados estilizados, colores, ni manejo de imágenes.

### 2.2. PDF Dinámico: `generate_dynamic_report_pdf()`

Versión profesional con diseño cuidado:

```python
PRIMARY = HexColor('#2dd4bf')
DARK = HexColor('#131313')
GRAY = HexColor('#6b7280')
LIGHT_BG = HexColor('#f3f4f6')
```

**Componentes**:
- `draw_footer()`: Dibuja fecha y número de página en cada página.
- `check_page()`: Verifica espacio restante; si falta, cierra página actual, abre nueva, redibuja header.
- `draw_header_area()`: Dibuja el título "REPORTE" con línea teal.
- `draw_field(label, value, field_type)`: Dibuja un campo con label en mayúsculas, valor debajo. Si `field_type == 'image'`, decodifica base64 y dibuja imagen.
- **repeat_group**: Cuando el tipo es `repeat_group`, el generador lee el valor del campo numérico vinculado (`repeat_count_field`), itera sobre cada instancia, renderiza un sub-encabezado "#N" y dibuja cada sub-campo indexado (`{key}_{i}_{subkey}`) con el mismo `draw_field()`.

**Manejo de imágenes**:

```python
if field_type == 'image' and value and value.startswith('data:image'):
    img_data = base64.b64decode(value.split(',', 1)[1])
    img_buf = io.BytesIO(img_data)
    img = ImageReader(img_buf)
    iw, ih = img.getSize()
    ratio = min(max_w / iw, max_h / ih, 1.0)
    dw, dh = iw * ratio, ih * ratio
    doc.drawImage(img, margin, y - dh, width=dw, height=dh)
```

- Extrae el base64 después de la coma (elimina el prefijo `data:image/png;base64,`).
- Escala la imagen proporcionalmente con un máximo de 8cm de alto.
- Si hay error (formato inválido, etc.), muestra mensaje de error en texto.

**Word-wrap con `_wrap_pdf()`**: Función mejorada que itera sobre palabras y acumula líneas hasta alcanzar el ancho máximo, calculado con `doc.stringWidth()`.

---

## 3. Frontend: React + Vite

### 3.1. API Client (`src/api.js`)

Axios instance con interceptores:

**Request interceptor**: Adjunta `Authorization: Bearer {access_token}` de localStorage.

**Response interceptor** (refresh automático):
1. Si response es 401 y no es un retry → marca `_retry = true`
2. Toma `refresh_token` de localStorage
3. Hace POST a `/api/auth/refresh/`
4. Guarda nuevo `access_token`
5. Reintenta la request original con el nuevo token
6. Si el refresh falla → limpia tokens y redirige a `/login`

**Módulos de API**:

```javascript
authAPI:      login, register, refresh, me
reportsAPI:   list, get, create, update, delete, downloadPDF
adminAPI:     list, get, downloadPDF
templatesAPI: listActive, adminList, adminGet, adminCreate, adminUpdate, adminDelete
dynamicReportsAPI: list, get, create, delete, downloadPDF,
                   adminList, adminGet, adminDelete, adminDownloadPDF
```

**`downloadBlob(blob, filename)`**: Helper que crea un objeto URL, dispara el download, y limpia.

---

### 3.2. Router (`App.jsx`)

```jsx
function AppContent() {
  useLocation();  // fuerza re-render en cambios de ruta
  const isAuth = !!localStorage.getItem('access_token');
  const isStaff = localStorage.getItem('is_staff') === 'true';

  return (
    <Routes>
      <Route path="/login" element={isAuth ? <Navigate to="/dashboard" /> : <Login />} />
      <Route path="/dashboard" element={isAuth ? <Dashboard /> : <Navigate to="/login" />} />
      <Route path="/report/create" element={isAuth ? <ReportForm /> : <Navigate to="/login" />} />
      <Route path="/report/:id" element={isAuth ? <ReportDetail /> : <Navigate to="/login" />} />
      <Route path="/admin" element={isAuth && isStaff ? <AdminPanel /> : <Navigate to={...} />} />
      ...catching routes redirect to /dashboard or /login
    </Routes>
  );
}
```

**Patrón**: `useLocation()` sin usar su valor fuerza re-render cuando la URL cambia, permitiendo que `isAuth` y `isStaff` se re-evalúen desde localStorage.

---

### 3.3. Componentes en Detalle

#### Login.jsx

| Estado | Uso |
|--------|-----|
| `isLogin` | boolean, toggle entre login y registro |
| `username`, `password` | Login form |
| `regUsername`, `regEmail`, `regPassword`, `regPassword2`, `firstName`, `lastName` | Registro form |

**Animación de toggle**: `toggleAuth()` aplica clases CSS `opacity-0 scale-95`, espera 300ms, cambia el estado, luego remueve las clases para hacer fade in.

**Parallax en blobs**: `useEffect` detecta `mousemove` y desplaza los blobs decorativos proporcionalmente a la posición del mouse.

**Login**: `POST /api/auth/login/` → guarda `access_token`, `refresh_token`, `is_staff` en localStorage → navega a `/dashboard`.

**Registro**: `POST /api/auth/register/` → automáticamente hace login con las mismas credenciales → guarda tokens → navega a `/dashboard`.

#### Dashboard.jsx

**Flujo de datos**:

```javascript
const fetchReports = async () => {
  const [tradRes, dynamicRes, templatesRes] = await Promise.all([
    isStaff ? adminAPI.list().catch(...) : reportsAPI.list().catch(...),
    isStaff ? dynamicReportsAPI.adminList().catch(...) : dynamicReportsAPI.list().catch(...),
    templatesAPI.listActive().catch(...),
  ]);
  setReports(tradRes.data);
  setDynamicReports(dynamicRes.data);
  setHasActiveTemplates(templatesRes.data?.length > 0);
};
```

**Fusión de datos**:

```javascript
const allItems = [
  ...reports.map(r => ({ ...r, _type: 'traditional' })),
  ...dynamicReports.map(r => ({ ...r, _type: 'dynamic', _templateName: r.template_name, _username: r.username })),
].sort(...);
```

- Agrega `_type` discriminante para saber cómo renderizar cada fila.
- Staff usa endpoints admin (ven todos los reportes), usuarios normales ven solo los suyos.
- Cada API call tiene `.catch(() => ({ data: [] }))` para que un fallo no rompa el resto.

**Ordenamiento**: Switch sobre `sortBy` con comparación de fechas o nombres.

**Selección múltiple**: `Set` de strings `"tipo-id"`. `toggleSelectAll()` crea un nuevo Set con todas las claves o vacío.

**Descarga y borrado**: Usa `isStaff` para decidir entre endpoint de usuario o admin.

#### ReportForm.jsx

**Estados principales**:

```javascript
const [reportType, setReportType] = useState(null);  // null | 'traditional' | {template object}
const [currentStep, setCurrentStep] = useState(0);    // 0=selección, 1-3=tradicional, 1=dinámico
const [formData, setFormData] = useState(INITIAL_FORM);  // datos del formulario tradicional
const [dynamicData, setDynamicData] = useState({});       // datos del formulario dinámico
```

**Flujo de selección**:
1. Paso 0: Muestra plantillas activas como tarjetas seleccionables
2. Si usuario elige plantilla → `handleSelectType(template)` → paso 1 directo (totalSteps=1)
3. Si usuario elige "tradicional" → `handleSelectType('traditional')` → formulario de 3 pasos (totalSteps=3)

**Renderizado dinámico**: `renderDynamicField(field, keyPrefix)` usa un `switch(field.type)` para renderizar el input apropiado. Para `type=image`, usa `<input type="file">` + `FileReader.readAsDataURL()` para convertir a base64. Para `type=repeat_group`, renderiza recursivamente los sub-campos con un `keyPrefix` encadenado (`{groupKey}_{i}_`) para evitar colisiones de clave.

**Submit**: 
- Tradicional: `reportsAPI.create(payload)` con defaults para campos vacíos.
- Dinámico: `dynamicReportsAPI.create({ template: reportType.id, data: dynamicData })`.

#### ReportDetail.jsx

**Detección de tipo**: `useLocation()` + `URLSearchParams` para leer `?type=dynamic`. `location.pathname.startsWith('/admin')` para detectar vista admin.

**Renderizado condicional**:
- Si `isDynamic`: renderiza los datos de `report.data` como pares key-value, con las imágenes renderizadas como `<img>`.
- Si no: renderiza los campos fijos de `LABELS` (20 campos), con campos largos en 2 columnas.

**PDF Download**: Usa el endpoint correspondiente según `admin` y `isDynamic`. Para dinámicos usa `downloadBlob()`.

#### AdminPanel.jsx

**Tres tabs**: `reports`, `templates`, `dynamic`.

| Tab | Componente | API |
|-----|-----------|-----|
| Reportes | Inline | `adminAPI.list()` + `dynamicReportsAPI.adminList()` |
| Plantillas | Inline + Modal | `templatesAPI.adminList()`, `adminCreate`, `adminUpdate`, `adminDelete` |
| Respuestas | `DynamicReportsView` (subcomponente) | `dynamicReportsAPI.adminList()` |

**CRUD de plantillas**:
- Modal de formulario con campos dinámicos.
- Cada campo tiene: label, type, placeholder, required, reorder (up/down), options (para select).
- **Editor visual de grupos repetibles**: Los campos `repeat_group` muestran sub-campos editables con la misma interfaz visual (label, tipo, opciones, requerido, mover, eliminar), sin necesidad de escribir JSON manualmente. Los sub-campos no pueden ser a su vez `repeat_group` (sin anidamiento).
- `generateKey(label)` convierte el label a snake_case para generar la `key` automáticamente.
- Save: `POST /api/admin/templates/` (crear) o `PUT /api/admin/templates/{id}/` (editar).

**Filtros**: Filtrado por `username`, `estado`, `fecha` con un array `.filter()` en el frontend (no en backend).

---

## 4. Diseño y Estilos (Tailwind CSS)

### 4.1. Sistema de Colores (Obsidian Flux)

Configurado en `tailwind.config.js` como colores personalizados. El tema es **oscuro nativo** (`darkMode: "class"` pero el HTML base ya tiene la clase).

### 4.2. Glass Cards

Patrón de diseño repetido en todo el frontend:

```css
.glass-card {
  background: rgba(32, 31, 31, 0.8);
  backdrop-filter: blur(20px);
  border: 1px solid rgba(60, 74, 70, 0.2);
}
```

### 4.3. Responsive Design

- **Mobile-first**: Estilos base para mobile (pantallas < 768px), clases `md:` para desktop.
- **Sidebar**: `hidden md:flex` — oculto en mobile, visible en desktop.
- **Tablas**: Horizontal scroll en mobile, contenido adicional en desktop (`hidden md:table-cell`).
- **FAB (Floating Action Button)**: `md:hidden fixed bottom-6 right-6` — solo visible en mobile.

### 4.4. Tipografía

- Headlines: Hanken Grotesk (500-700 weight)
- Body: Hanken Grotesk (400 weight)
- Labels (textos pequeños, tabs, botones): JetBrains Mono (500 weight, monospace)

---

## 5. Flujos de Trabajo Completo

### 5.1. Usuario crea reporte tradicional

```
1. Login (/login) → POST /api/auth/login/ → tokens → localStorage
2. Dashboard (/dashboard) → GET /api/reports/ + /api/dynamic-reports/ + /api/templates/
3. Click "Nuevo Informe" → /report/create
4. ReportForm paso 0: ve plantillas activas (GET /api/templates/)
5. Elige "tradicional" → formulario 3 pasos
6. Paso 3: click "Generar PDF" → POST /api/reports/ → navigate /dashboard
7. Dashboard: nuevo reporte aparece en la tabla
8. Click fila → /report/:id → ReportDetail
9. Click "Descargar PDF" → GET /api/reports/{id}/pdf/ → descarga blob
```

### 5.2. Usuario crea reporte dinámico (con plantilla)

```
1. Login → Dashboard
2. Click "Nuevo Informe" → /report/create
3. Paso 0: ve plantillas activas
4. Elige "Informe Completo de Mascota" → setReportType(template)
5. Llena campos: nombre, especie, sube foto (FileReader → base64)
6. Click "Enviar Reporte" → POST /api/dynamic-reports/ con { template: id, data: {...} }
7. Dashboard: reporte dinámico aparece en la tabla (icono diferente, badge "Plantilla")
8. Click → /report/5?type=dynamic → ReportDetail con vista dinámica
9. Click "Descargar PDF" → GET /api/dynamic-reports/{id}/pdf/ → PDF profesional con imagen
```

### 5.3. Admin gestiona plantillas

```
1. Admin login → Dashboard
2. Click "Panel Admin" en menú de usuario → /admin
3. Tab "Plantillas" → GET /api/admin/templates/
4. Click "Nueva Plantilla" → modal
5. Agrega campos (label, type, required, options)
6. Marca "Habilitar plantilla para usuarios" → is_active=true
7. Click "Crear Plantilla" → POST /api/admin/templates/
8. Tab "Reportes": ve todos los reportes del sistema
9. Tab "Respuestas": ve todos los reportes dinámicos creados
```

---

## 6. Patrones y Buenas Prácticas

### 6.1. Discriminante `_type`

Para fusionar dos tipos de datos (tradicional y dinámico) en una sola tabla, se agrega `_type` a cada objeto:

```javascript
const allItems = [
  ...reports.map(r => ({ ...r, _type: 'traditional' })),
  ...dynamicReports.map(r => ({ ...r, _type: 'dynamic' })),
];
```

Luego en el renderizado:

```jsx
{item._type === 'dynamic' ? <DynamicView /> : <TraditionalView />}
```

### 6.2. Catch por llamada individual

En lugar de un solo `try/catch` que abarque todo, cada API call tiene su propio `.catch()` para que una falla no bloquee las demás:

```javascript
const [a, b] = await Promise.all([
  api.list().catch(() => ({ data: [] })),
  api.adminList().catch(() => ({ data: [] })),
]);
```

### 6.3. Tokens de autenticación en localStorage

- `access_token`: Token JWT de corta duración (1 hora).
- `refresh_token`: Token de larga duración (7 días) para renovar.
- `is_staff`: Booleano en string para guards de ruta y UI condicional.

### 6.4. Set para selección múltiple

```javascript
const [selected, setSelected] = useState(new Set());

const toggleSelect = (key) => {
  setSelected(prev => {
    const next = new Set(prev);
    if (next.has(key)) next.delete(key); else next.add(key);
    return next;
  });
};
```

Ventaja: operaciones O(1) para agregar/eliminar/verificar, y `Set` es iterable.

### 6.5. Blob Download

```javascript
function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
```

### 6.6. Base64 para imágenes

Las imágenes se almacenan como strings base64 con prefijo `data:image/...`:

- **Ventaja**: No requiere multipart/form-data, se envía como JSON normal en un solo request.
- **Desventaja**: Aumenta el tamaño (~33% más que binario), no ideal para archivos grandes.
- **Uso**: Adecuado para fotos de mascotas, firmas, capturas pequeñas (< 5MB).

---

## 7. Comandos Útiles

```bash
# Backend
python manage.py runserver                     # Iniciar servidor
python manage.py makemigrations                 # Crear migraciones
python manage.py migrate                        # Aplicar migraciones
python manage.py createsuperuser                # Crear admin
python manage.py seed_templates                 # Crear plantillas de ejemplo
python manage.py shell                          # Consola interactiva

# Frontend
npm run dev                                     # Servidor de desarrollo
npm run build                                   # Build producción
npm run preview                                 # Preview del build

# API tests
curl http://localhost:8000/api/auth/login/ -X POST -H "Content-Type: application/json" -d '{"username":"admin","password":"..."}'
curl http://localhost:8000/api/dynamic-reports/ -H "Authorization: Bearer <token>"
```

---

## 8. Preguntas Frecuentes de Estudio

**¿Cómo se asegura que un usuario solo vea sus propios reportes?**
Cada ViewSet para usuarios normales sobrescribe `get_queryset()` para filtrar por `user=self.request.user`.

**¿Por qué AdminReportViewSet es ReadOnlyModelViewSet?**
Los admins pueden ver todos los reportes pero no modificarlos. Para los dinámicos, el admin puede eliminarlos (ModelViewSet con http_method_names limitados).

**¿Cómo se maneja el refresco de tokens?**
Interceptor de Axios: si una request responde 401, automáticamente intenta renovar el token con `POST /api/auth/refresh/`. Si falla, redirige a `/login`.

**¿Por qué las imágenes se guardan como base64 y no como archivos?**
Simplicidad: el formulario envía un solo JSON en lugar de multipart. El backend no necesita manejar almacenamiento de archivos. La desventaja es el tamaño, pero es aceptable para casos de uso típicos.

**¿Cómo se decide qué plantillas mostrar a los usuarios?**
`ActiveTemplateListView` filtra `is_active=True`. El frontend llama a `GET /api/templates/` para obtener solo las activas. Las inactivas solo son visibles en el panel admin.

**¿Qué pasa si un admin borra una plantilla con respuestas?**
Las respuestas se borran en cascada (`on_delete=CASCADE`). Para evitarlo, el admin debe desactivar la plantilla en lugar de borrarla.

**¿Cómo se genera el PDF para un reporte dinámico?**
`generate_dynamic_report_pdf()` itera sobre `template.fields`, y para cada campo renderiza su label y valor. Si el campo es tipo `image`, decodifica base64 y dibuja la imagen escalada. Si es `repeat_group`, lee el contador del campo numérico vinculado e itera sobre cada instancia renderizando los sub-campos indexados.

**¿Cómo funciona el campo `repeat_group`?**
Un campo `repeat_group` contiene sub-campos (text, image, select, etc.) que se repiten N veces según el valor de un campo numérico referenciado por `repeat_count_field`. Si `cantidad_mascotas=3`, se renderizan 3 instancias del grupo. Los datos se guardan con claves compuestas `{groupKey}_{índice}_{subKey}` para evitar colisiones.

**¿Cómo se editan los sub-campos de un `repeat_group` en el panel admin?**
Con un editor visual idéntico al de los campos principales: label, tipo (sin repeat_group para evitar anidamiento), opciones para select, toggle requerido, y botones para reordenar/eliminar. No es necesario escribir JSON manualmente.

**¿Qué pasa con las imágenes dentro de un `repeat_group` en el PDF?**
El generador de PDF maneja los sub-campos de tipo `image` igual que los campos normales: decodifica base64, escala y dibuja. Cada instancia del grupo se renderiza con su numeración y sub-campos correspondientes.
