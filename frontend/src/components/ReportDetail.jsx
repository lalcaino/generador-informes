import { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { reportsAPI, adminAPI, authAPI, dynamicReportsAPI, downloadBlob } from '../api';

const LABELS = {
  nombre_proyecto: 'Nombre del Proyecto',
  responsable: 'Responsable',
  equipo: 'Equipo',
  cliente: 'Cliente',
  username: 'Creado por',
  fecha_inicio: 'Fecha de Inicio',
  fecha_fin: 'Fecha de Fin',
  descripcion: 'Descripción',
  objetivo_general: 'Objetivo General',
  objetivos_esp: 'Objetivos Específicos',
  estado: 'Estado',
  porcentaje: 'Avance',
  logros: 'Logros',
  pendientes: 'Pendientes',
  riesgos: 'Riesgos',
  mitigacion: 'Plan de Mitigación',
  presupuesto: 'Presupuesto Total',
  presupuesto_usado: 'Presupuesto Usado',
  recursos_extra: 'Recursos Extra',
  conclusion: 'Conclusión',
  proximos_pasos: 'Próximos Pasos',
  comentarios: 'Comentarios',
};

const ReportDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const query = new URLSearchParams(location.search);
  const admin = location.pathname.startsWith('/admin');
  const isDynamic = query.get('type') === 'dynamic';
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [user, setUser] = useState(null);
  const [showMenu, setShowMenu] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    authAPI.me().then(res => setUser(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setShowMenu(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        if (isDynamic) {
          const api = admin ? dynamicReportsAPI.adminGet : dynamicReportsAPI.get;
          const res = await api(id);
          setReport(res.data);
        } else {
          const api = admin ? adminAPI.get : reportsAPI.get;
          const res = await api(id);
          setReport(res.data);
        }
      } catch (err) {
        if (err.response?.status === 401) return navigate('/login');
        if (err.response?.status === 403) return navigate('/dashboard');
        setError('Error al cargar el informe');
      } finally {
        setLoading(false);
      }
    })();
  }, [id, admin, isDynamic]);

  const handleDownload = async () => {
    try {
      const api = admin ? adminAPI.downloadPDF : reportsAPI.downloadPDF;
      const res = await api(id);
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `reporte-${report?.nombre_proyecto || id}.pdf`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      alert('Error al descargar el PDF');
    }
  };

  if (loading) return (
    <div className="bg-[#FAFAF8] min-h-screen flex items-center justify-center">
      <div className="animate-spin rounded-full border-4 border-[#1A6B5A]/30 border-t-[#1A6B5A] h-10 w-10"></div>
    </div>
  );

  if (error) return (
    <div className="bg-[#FAFAF8] min-h-screen flex items-center justify-center">
      <p className="text-[#C93535]">{error}</p>
    </div>
  );

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('is_staff');
    navigate('/login');
  };

  if (!report) return null;

  const handleDynamicDownload = async () => {
    try {
      const api = admin ? dynamicReportsAPI.adminDownloadPDF : dynamicReportsAPI.downloadPDF;
      const res = await api(id);
      downloadBlob(res.data, `${report.template_name || 'reporte'}_${id}.pdf`);
    } catch {
      alert('Error al descargar PDF');
    }
  };

  if (isDynamic) {
    return (
      <div className="bg-[#FAFAF8] min-h-screen">
        <header className="flex items-center justify-between px-4 md:px-10 py-3 bg-white/92 backdrop-blur-md border-b border-[#E0DED8]">
          <div className="flex items-center gap-2 md:gap-4">
            <button onClick={() => navigate(admin ? '/admin' : '/dashboard')} className="material-symbols-outlined text-[#9E9B94] hover:text-[#1A6B5A] transition-colors">arrow_back</button>
            <svg width="28" height="28" viewBox="0 0 52 52" fill="none">
              <rect x="1.5" y="1.5" width="49" height="49" rx="10" stroke="#1A6B5A" strokeWidth="1.5"/>
              <rect x="1.5" y="1.5" width="49" height="49" rx="10" fill="#EEF7F5"/>
              <line x1="14" y1="18" x2="38" y2="18" stroke="#1A6B5A" strokeWidth="2" strokeLinecap="round"/>
              <line x1="14" y1="26" x2="32" y2="26" stroke="#1A6B5A" strokeWidth="2" strokeLinecap="round"/>
              <line x1="14" y1="34" x2="24" y2="34" stroke="#1A6B5A" strokeWidth="2" strokeLinecap="round"/>
              <circle cx="38" cy="34" r="6" fill="#1A6B5A"/>
              <line x1="38" y1="31" x2="38" y2="37" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
              <line x1="35" y1="34" x2="41" y2="34" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
            </svg>
            <span className="font-sans text-[16px] font-semibold text-[#1C1B18]">Fieldnote<span className="text-[#1A6B5A]">.</span></span>
          </div>
          <div className="flex items-center gap-2 md:gap-4">
            <button onClick={handleDynamicDownload} className="flex items-center gap-1.5 bg-[#1A6B5A] text-white px-4 md:px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-[#2A8A72] transition-all">
              <span className="material-symbols-outlined text-lg md:text-xl">download</span>
              <span className="hidden md:inline">Descargar PDF</span>
              <span className="md:hidden">PDF</span>
            </button>
            <div className="relative" ref={menuRef}>
              <button onClick={() => setShowMenu(!showMenu)} className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-[#D6EDE8] flex items-center justify-center text-[#1A6B5A] font-bold cursor-pointer hover:opacity-80 text-sm md:text-base">
                {user ? (user.first_name?.[0] || user.username[0]).toUpperCase() : 'A'}
              </button>
              {showMenu && (
                <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-[#E0DED8] rounded-lg shadow-xl overflow-hidden z-50">
                  <div className="px-4 py-3 border-b border-[#E0DED8]">
                    <p className="text-sm text-[#1C1B18] font-semibold">{user ? `${user.first_name} ${user.last_name}`.trim() || user.username : '...'}</p>
                    <p className="text-xs text-[#767269]">{user?.email || ''}</p>
                  </div>
                  <button onClick={handleLogout} className="w-full flex items-center gap-3 px-5 py-3.5 text-[#1C1B18] hover:bg-[#F4F3EE] transition-colors font-sans text-sm border-t border-[#E0DED8]">
                    <span className="material-symbols-outlined text-[#9E9B94] text-lg">logout</span>
                    Cerrar sesión
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="max-w-4xl mx-auto px-4 md:px-10 py-6 md:py-12">
          <div className="bg-white border border-[#E0DED8] rounded-lg p-5 md:p-10 shadow-sm">
            <div className="mb-6 md:mb-8">
              <h1 className="font-sans text-[24px] md:text-[28px] font-semibold text-[#1C1B18] mb-1">{report.template_name}</h1>
              <p className="font-mono text-[11px] text-[#9E9B94]">por {report.username} · {report.created_at?.slice(0, 10)}</p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 md:gap-y-5">
              {Object.entries(report.data || {}).map(([key, value]) => (
                <div key={key}>
                  <p className="font-mono text-[9px] tracking-widest uppercase text-[#1A6B5A] mb-1">{key}</p>
                  {typeof value === 'string' && value.startsWith('data:image') ? (
                    <img src={value} alt={key} className="max-h-48 rounded-lg border border-[#E0DED8]" />
                  ) : (
                    <p className="text-sm text-[#1C1B18]">{String(value)}</p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </main>
      </div>
    );
  }

  const FIELDS = admin
    ? Object.keys(LABELS)
    : Object.keys(LABELS).filter(k => k !== 'username');

  return (
    <div className="bg-[#FAFAF8] min-h-screen">
      <header className="flex items-center justify-between px-4 md:px-10 py-3 bg-white/92 backdrop-blur-md border-b border-[#E0DED8]">
        <div className="flex items-center gap-2 md:gap-4">
          <button onClick={() => navigate(admin ? '/admin' : '/dashboard')} className="material-symbols-outlined text-[#9E9B94] hover:text-[#1A6B5A] transition-colors">arrow_back</button>
          <svg width="28" height="28" viewBox="0 0 52 52" fill="none">
            <rect x="1.5" y="1.5" width="49" height="49" rx="10" stroke="#1A6B5A" strokeWidth="1.5"/>
            <rect x="1.5" y="1.5" width="49" height="49" rx="10" fill="#EEF7F5"/>
            <line x1="14" y1="18" x2="38" y2="18" stroke="#1A6B5A" strokeWidth="2" strokeLinecap="round"/>
            <line x1="14" y1="26" x2="32" y2="26" stroke="#1A6B5A" strokeWidth="2" strokeLinecap="round"/>
            <line x1="14" y1="34" x2="24" y2="34" stroke="#1A6B5A" strokeWidth="2" strokeLinecap="round"/>
            <circle cx="38" cy="34" r="6" fill="#1A6B5A"/>
            <line x1="38" y1="31" x2="38" y2="37" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
            <line x1="35" y1="34" x2="41" y2="34" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
          <span className="font-sans text-[16px] font-semibold text-[#1C1B18]">Fieldnote<span className="text-[#1A6B5A]">.</span></span>
        </div>
        <div className="flex items-center gap-2 md:gap-4">
          <button onClick={handleDownload} className="flex items-center gap-1.5 bg-[#1A6B5A] text-white px-4 md:px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-[#2A8A72] transition-all">
            <span className="material-symbols-outlined text-lg md:text-xl">download</span>
            <span className="hidden md:inline">Descargar PDF</span>
            <span className="md:hidden">PDF</span>
          </button>
          <div className="relative" ref={menuRef}>
            <button onClick={() => setShowMenu(!showMenu)} className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-[#D6EDE8] flex items-center justify-center text-[#1A6B5A] font-bold cursor-pointer hover:opacity-80 text-sm md:text-base">
              {user ? (user.first_name?.[0] || user.username[0]).toUpperCase() : 'A'}
            </button>
            {showMenu && (
              <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-[#E0DED8] rounded-lg shadow-xl overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-[#E0DED8]">
                  <p className="text-sm text-[#1C1B18] font-semibold">{user ? `${user.first_name} ${user.last_name}`.trim() || user.username : '...'}</p>
                  <p className="text-xs text-[#767269]">{user?.email || ''}</p>
                </div>
                {localStorage.getItem('is_staff') === 'true' && !admin && (
                  <button onClick={() => { setShowMenu(false); navigate('/admin'); }} className="w-full flex items-center gap-3 px-5 py-3.5 text-[#1C1B18] hover:bg-[#F4F3EE] transition-colors font-sans text-sm">
                    <span className="material-symbols-outlined text-[#9E9B94] text-lg">admin_panel_settings</span>
                    Panel Admin
                  </button>
                )}
                <button onClick={handleLogout} className="w-full flex items-center gap-3 px-5 py-3.5 text-[#1C1B18] hover:bg-[#F4F3EE] transition-colors font-sans text-sm border-t border-[#E0DED8]">
                  <span className="material-symbols-outlined text-[#9E9B94] text-lg">logout</span>
                  Cerrar sesión
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 md:px-10 py-6 md:py-12">
        <div className="bg-white border border-[#E0DED8] rounded-lg p-5 md:p-10 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-start md:justify-between mb-6 md:mb-8">
            <div>
              <h1 className="font-sans text-[24px] md:text-[28px] font-semibold text-[#1C1B18] mb-1">{report.nombre_proyecto}</h1>
              <p className="text-sm text-[#767269]">{report.responsable} · {report.cliente}</p>
            </div>
            <span className={`inline-flex items-center gap-1.5 px-3 md:px-4 py-1 md:py-1.5 self-start mt-2 md:mt-0 rounded-full font-mono text-[9px] md:text-[10px] font-semibold ${
              report.estado === 'completado' ? 'bg-[#e6f4ee] text-[#1a7a42]' :
              report.estado === 'en_curso' ? 'bg-[#D6EDE8] text-[#1A6B5A]' :
              report.estado === 'en_pausa' ? 'bg-[#FFF4E0] text-[#B86800]' :
              'bg-[#EDECEA] text-[#767269] border border-[#D0CEC8]'
            }`}>
              <span className="w-1 h-1 rounded-full bg-current"></span>
              {report.estado === 'planificacion' ? 'Planificación' : report.estado === 'en_curso' ? 'En curso' : report.estado === 'completado' ? 'Completado' : report.estado}
            </span>
          </div>

          <div className="w-full bg-[#EDECEA] rounded-full h-1.5 mb-6 md:mb-8">
            <div className={`h-full rounded-full ${report.porcentaje >= 70 ? 'bg-[#1A6B5A]' : report.porcentaje >= 40 ? 'bg-[#2A8A72]' : 'bg-[#C93535]'}`} style={{ width: `${report.porcentaje}%` }}></div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 md:gap-y-5">
            {FIELDS.map(key => {
              if (key === 'estado' || key === 'porcentaje' || key === 'nombre_proyecto' || key === 'responsable') return null;
              const val = report[key];
              if (val === null || val === undefined || val === '') return null;
              return (
                <div key={key} className={key === 'descripcion' || key === 'objetivo_general' || key === 'objetivos_esp' || key === 'logros' || key === 'pendientes' || key === 'conclusion' || key === 'proximos_pasos' || key === 'comentarios' ? 'md:col-span-2' : ''}>
                  <p className="font-mono text-[9px] tracking-widest uppercase text-[#1A6B5A] mb-1">{LABELS[key]}</p>
                  <p className="text-sm text-[#1C1B18]">{String(val)}</p>
                </div>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
};

export default ReportDetail;
