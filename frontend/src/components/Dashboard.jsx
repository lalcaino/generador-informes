import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { reportsAPI, authAPI, dynamicReportsAPI, templatesAPI, adminAPI, downloadBlob } from '../api';

const SORT_OPTIONS = [
  { value: 'recent', label: 'Más reciente' },
  { value: 'oldest', label: 'Más antiguo' },
  { value: 'name_asc', label: 'Nombre A-Z' },
  { value: 'name_desc', label: 'Nombre Z-A' },
];

const Dashboard = () => {
  const [reports, setReports] = useState([]);
  const [dynamicReports, setDynamicReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasActiveTemplates, setHasActiveTemplates] = useState(false);
  const [error, setError] = useState('');
  const [sortBy, setSortBy] = useState('recent');
  const [selected, setSelected] = useState(new Set());
  const [selectAll, setSelectAll] = useState(false);
  const navigate = useNavigate();
  const isStaff = localStorage.getItem('is_staff') === 'true';

  const fetchReports = async () => {
    setLoading(true);
    setError('');
    try {
      const [tradRes, dynamicRes, templatesRes] = await Promise.all([
        isStaff ? adminAPI.list().catch(() => ({ data: [] })) : reportsAPI.list().catch(() => ({ data: [] })),
        isStaff ? dynamicReportsAPI.adminList().catch(() => ({ data: [] })) : dynamicReportsAPI.list().catch(() => ({ data: [] })),
        templatesAPI.listActive().catch(() => ({ data: [] })),
      ]);
      setReports(tradRes.data);
      setDynamicReports(dynamicRes.data);
      setHasActiveTemplates(templatesRes.data?.length > 0);
    } catch (err) {
      if (err.response?.status === 401) {
        navigate('/login');
        return;
      }
      setError('Error al cargar informes. ¿El backend está corriendo?');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const handleDelete = async (id, type) => {
    if (!window.confirm('¿Eliminar este informe?')) return;
    try {
      if (type === 'dynamic') {
        await (isStaff ? dynamicReportsAPI.adminDelete(id) : dynamicReportsAPI.delete(id));
      } else {
        await reportsAPI.delete(id);
      }
      fetchReports();
    } catch (err) {
      setError('Error al eliminar el informe');
    }
  };

  const handleDownload = async (item) => {
    try {
      if (item._type === 'dynamic') {
        const api = isStaff ? dynamicReportsAPI.adminDownloadPDF : dynamicReportsAPI.downloadPDF;
        const res = await api(item.id);
        downloadBlob(res.data, `${item._templateName || 'reporte'}_${item.id}.pdf`);
      } else {
        const api = isStaff ? adminAPI.downloadPDF : reportsAPI.downloadPDF;
        const res = await api(item.id);
        downloadBlob(res.data, `reporte-${item.nombre_proyecto || item.id}.pdf`);
      }
    } catch {
      alert('Error al descargar');
    }
  };

  const handleDownloadSelected = () => {
    selected.forEach(key => {
      const item = allItems.find(i => `${i._type}-${i.id}` === key);
      if (item) handleDownload(item);
    });
  };

  const toggleSelect = (key) => {
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectAll) {
      setSelected(new Set());
      setSelectAll(false);
    } else {
      setSelected(new Set(allItems.map(i => `${i._type}-${i.id}`)));
      setSelectAll(true);
    }
  };

  const getName = (item) => item._type === 'dynamic' ? (item._templateName || '') : (item.nombre_proyecto || '');
  const getDate = (item) => new Date(item.created_at || item.creado_en || 0);

  const allItems = [
    ...reports.map(r => ({ ...r, _type: 'traditional' })),
    ...dynamicReports.map(r => ({ ...r, _type: 'dynamic', _templateName: r.template_name, _username: r.username })),
  ].sort((a, b) => {
    switch (sortBy) {
      case 'oldest': return getDate(a) - getDate(b);
      case 'name_asc': return getName(a).localeCompare(getName(b));
      case 'name_desc': return getName(b).localeCompare(getName(a));
      default: return getDate(b) - getDate(a);
    }
  });

  useEffect(() => {
    setSelectAll(allItems.length > 0 && selected.size === allItems.length);
  }, [selected, allItems.length]);

  const sentCount = reports.filter(r => r.estado === 'completado').length;
  const draftCount = reports.filter(r => r.estado !== 'completado').length;
  const totalCount = allItems.length;

  const [user, setUser] = useState(null);
  const [showLogout, setShowLogout] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    authAPI.me().then(res => setUser(res.data)).catch(() => {});
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('is_staff');
    navigate('/login');
  };

  useEffect(() => {
    const handleClick = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) setShowLogout(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  return (
    <div className="min-h-screen bg-[#FAFAF8]">
      <header className="fixed top-0 left-0 w-full z-50 flex justify-between items-center px-4 md:px-10 py-3 bg-white/92 backdrop-blur-md border-b border-[#E0DED8]">
        <div className="flex items-center gap-2 md:gap-4">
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
        <div className="flex items-center gap-3 md:gap-6">
          <div className="hidden md:flex gap-8 items-center mr-8">
            <a className="font-mono text-[11px] tracking-wider text-[#1A6B5A] border-b-2 border-[#1A6B5A] pb-1" href="#">Dashboard</a>
            <a className="font-mono text-[11px] tracking-wider text-[#9E9B94] hover:text-[#1A6B5A] transition-colors" href="#">Historial</a>
            <a className="font-mono text-[11px] tracking-wider text-[#9E9B94] hover:text-[#1A6B5A] transition-colors" href="#">Insights</a>
            {isStaff && <a className="font-mono text-[11px] tracking-wider text-[#9E9B94] hover:text-[#1A6B5A] transition-colors" href="#" onClick={() => navigate('/admin')}>Admin</a>}
          </div>
          <span className="material-symbols-outlined text-[#9E9B94] hover:text-[#1A6B5A] transition-colors text-xl md:text-2xl cursor-pointer">notifications</span>
          <div className="relative" ref={menuRef}>
            <button onClick={() => setShowLogout(!showLogout)} className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-[#D6EDE8] flex items-center justify-center text-[#1A6B5A] font-bold cursor-pointer hover:opacity-80 text-sm md:text-base">
              A
            </button>
            {showLogout && (
              <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-[#E0DED8] rounded-lg shadow-xl overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-[#E0DED8]">
                  <p className="text-sm text-[#1C1B18] font-semibold">{user ? `${user.first_name} ${user.last_name}`.trim() || user.username : '...'}</p>
                  <p className="text-xs text-[#767269]">{user?.email || ''}</p>
                </div>
                {isStaff && (
                  <button onClick={() => { setShowLogout(false); navigate('/admin'); }} className="w-full flex items-center gap-3 px-5 py-3.5 text-[#1C1B18] hover:bg-[#F4F3EE] transition-colors font-sans text-sm">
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

      <div className="pt-14 md:pt-20 md:flex min-h-screen">
        <aside className="hidden md:flex flex-col h-full w-64 bg-[#F4F3EE] border-r border-[#E0DED8] py-8 px-4 gap-6">
          <div className="px-4 mb-2">
            <h2 className="font-sans text-[14px] font-semibold text-[#1A6B5A]">Menú Principal</h2>
            <p className="font-mono text-[10px] tracking-wider text-[#9E9B94] mt-0.5">Resumen y Analítica</p>
          </div>
          <nav className="flex flex-col gap-1.5">
            <a className="flex items-center gap-3 bg-[#D6EDE8] text-[#1A6B5A] rounded-lg px-4 py-3 active:scale-[0.98] transition-transform" href="#">
              <span className="material-symbols-outlined text-[20px]">description</span>
              <span className="font-sans text-[12px] font-semibold">Mis Reportes</span>
            </a>
            {hasActiveTemplates && (
              <a className="flex items-center gap-3 text-[#767269] hover:bg-[#EDECEA] hover:text-[#1C1B18] px-4 py-3 rounded-lg transition-all active:scale-[0.98]" href="#" onClick={() => navigate('/report/create')}>
                <span className="material-symbols-outlined text-[20px]">add_circle</span>
                <span className="font-sans text-[12px] font-semibold">Generar Nuevo Reporte</span>
              </a>
            )}
            {isStaff && <a className="flex items-center gap-3 text-[#767269] hover:bg-[#EDECEA] hover:text-[#1C1B18] px-4 py-3 rounded-lg transition-all active:scale-[0.98]" href="#" onClick={() => navigate('/admin')}>
              <span className="material-symbols-outlined text-[20px]">admin_panel_settings</span>
              <span className="font-sans text-[12px] font-semibold">Panel Admin</span>
            </a>}
          </nav>
          <div className="mt-auto p-4">
            <button className="w-full py-3 px-4 border border-[#D0CEC8] text-[#767269] rounded-lg font-sans text-[12px] font-semibold hover:bg-[#EDECEA] transition-colors">
              Soporte
            </button>
          </div>
        </aside>

        <main className="flex-1 px-4 md:px-10 py-6 md:py-8">
          <div className="max-w-[1440px] mx-auto">
            <header className="flex flex-col md:flex-row md:justify-between md:items-end mb-6 md:mb-10">
              <div>
                <h1 className="font-sans text-[28px] md:text-[32px] font-semibold text-[#1C1B18] mb-1">Mis Informes</h1>
                <p className="hidden md:block text-sm text-[#767269]">Gestiona y analiza tus informes generados recientemente.</p>
              </div>
              <div className="flex items-center gap-3 mt-3 md:mt-0">
                <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3 py-2 text-xs md:text-sm font-sans focus:border-[#1A6B5A] focus:shadow-[0_0_0_3px_rgba(26,107,90,0.1)]">
                  {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
                {hasActiveTemplates && (
                  <button onClick={() => navigate('/report/create')} className="hidden md:flex items-center gap-2 bg-[#1A6B5A] text-white px-5 py-2.5 rounded-lg font-sans text-sm font-semibold hover:bg-[#2A8A72] transition-all">
                    <span className="material-symbols-outlined text-[18px]">add</span>
                    Nuevo Informe
                  </button>
                )}
              </div>
            </header>

            <div className="grid grid-cols-4 gap-2 md:gap-4 mb-6 md:mb-10">
              <div className="bg-white border border-[#E0DED8] rounded-lg p-3 md:p-5 flex flex-col justify-between">
                <span className="font-mono text-[9px] md:text-[10px] tracking-widest uppercase text-[#1A6B5A]">Total</span>
                <div className="mt-2 md:mt-3">
                  <span className="text-2xl md:text-4xl font-bold leading-tight text-[#1C1B18]">{totalCount}</span>
                </div>
              </div>
              <div className="bg-white border border-[#E0DED8] rounded-lg p-3 md:p-5 flex flex-col justify-between">
                <span className="font-mono text-[9px] md:text-[10px] tracking-widest uppercase text-[#767269]">Enviados</span>
                <div className="mt-2 md:mt-3 text-2xl md:text-4xl font-bold leading-tight text-[#1C1B18]">{sentCount}</div>
              </div>
              <div className="bg-white border border-[#E0DED8] rounded-lg p-3 md:p-5 flex flex-col justify-between">
                <span className="font-mono text-[9px] md:text-[10px] tracking-widest uppercase text-[#767269]">Borradores</span>
                <div className="mt-2 md:mt-3 text-2xl md:text-4xl font-bold leading-tight text-[#1C1B18]">{draftCount}</div>
              </div>
              <div className="bg-white border border-[#E0DED8] rounded-lg p-3 md:p-5 flex flex-col justify-between">
                <span className="font-mono text-[9px] md:text-[10px] tracking-widest uppercase text-[#767269]">Plantillas</span>
                <div className="mt-2 md:mt-3 text-2xl md:text-4xl font-bold leading-tight text-[#1C1B18]">{dynamicReports.length}</div>
              </div>
            </div>

            {error && (
              <div className="mb-4 p-4 bg-white border border-[#C93535]/30 rounded-lg">
                <p className="text-sm text-[#C93535]">{error}</p>
              </div>
            )}

            {loading ? (
              <div className="bg-white border border-[#E0DED8] rounded-lg p-8 md:p-12 flex items-center justify-center">
                <div className="animate-spin rounded-full border-4 border-[#1A6B5A]/30 border-t-[#1A6B5A] h-10 w-10"></div>
              </div>
            ) : (
              <section className="bg-white border border-[#E0DED8] rounded-lg overflow-hidden">
                <div className="p-4 md:p-5 border-b border-[#E0DED8] flex flex-wrap items-center gap-3">
                  <h3 className="font-sans text-[15px] md:text-[16px] font-semibold text-[#1C1B18] mr-auto">Actividad Reciente</h3>
                  {selected.size > 0 && (
                    <button onClick={handleDownloadSelected} className="flex items-center gap-1.5 bg-[#D6EDE8] text-[#1A6B5A] px-3 py-1.5 rounded-lg text-xs font-semibold hover:bg-[#EEF7F5] transition-colors">
                      <span className="material-symbols-outlined text-[16px]">file_download</span>
                      Descargar {selected.size}
                    </button>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="bg-[#F4F3EE]">
                        <th className="px-2 md:px-4 py-2 md:py-3 w-8 md:w-12">
                          <input type="checkbox" className="rounded border-[#D0CEC8] text-[#1A6B5A] focus:ring-[#1A6B5A]" checked={selectAll} onChange={toggleSelectAll} />
                        </th>
                        <th className="px-3 md:px-5 py-2 md:py-3 font-mono text-[9px] md:text-[10px] uppercase tracking-widest text-[#767269] font-semibold">Título</th>
                        <th className="hidden md:table-cell px-3 md:px-5 py-2 md:py-3 font-mono text-[9px] md:text-[10px] uppercase tracking-widest text-[#767269] font-semibold">Tipo</th>
                        <th className="px-3 md:px-5 py-2 md:py-3 font-mono text-[9px] md:text-[10px] uppercase tracking-widest text-[#767269] font-semibold">Estado</th>
                        <th className="hidden md:table-cell px-3 md:px-5 py-2 md:py-3 font-mono text-[9px] md:text-[10px] uppercase tracking-widest text-[#767269] font-semibold">Creado</th>
                        <th className="px-3 md:px-5 py-2 md:py-3 font-mono text-[9px] md:text-[10px] uppercase tracking-widest text-[#767269] font-semibold">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E0DED8]">
                      {allItems.length === 0 ? (
                        <tr>
                          <td colSpan={6} className="px-3 md:px-5 py-6 md:py-10 text-center text-sm text-[#767269]">
                            No hay informes todavía.
                          </td>
                        </tr>
                      ) : (
                        allItems.map((item) => {
                          const key = `${item._type}-${item.id}`;
                          return (
                            <tr key={key} className={`hover:bg-[#F4F3EE] transition-colors cursor-pointer group ${selected.has(key) ? 'bg-[#EEF7F5]' : ''}`} onClick={() => navigate(item._type === 'dynamic' ? `/report/${item.id}?type=dynamic` : `/report/${item.id}`)}>
                              <td className="px-2 md:px-4 py-3 md:py-4" onClick={e => e.stopPropagation()}>
                                <input type="checkbox" className="rounded border-[#D0CEC8] text-[#1A6B5A] focus:ring-[#1A6B5A]" checked={selected.has(key)} onChange={() => toggleSelect(key)} />
                              </td>
                              <td className="px-3 md:px-5 py-3 md:py-4">
                                <div className="flex items-center gap-2 md:gap-3">
                                  <div className={`w-8 h-8 md:w-9 md:h-9 rounded-lg flex items-center justify-center ${item._type === 'dynamic' ? 'bg-[#D6EDE8]' : 'bg-[#EEF7F5]'}`}>
                                    <span className={`material-symbols-outlined text-lg md:text-xl ${item._type === 'dynamic' ? 'text-[#2A8A72]' : 'text-[#1A6B5A]'}`}>
                                      {item._type === 'dynamic' ? 'view_quilt' : 'description'}
                                    </span>
                                  </div>
                                  <div>
                                    <p className="text-sm md:text-[14px] text-[#1C1B18] group-hover:text-[#1A6B5A] transition-colors font-medium">{item._type === 'dynamic' ? item._templateName : item.nombre_proyecto}</p>
                                    <p className="font-mono text-[10px] text-[#9E9B94] mt-0.5">
                                      {item._type === 'dynamic' ? `por ${item._username}` : `Cliente: ${item.cliente || '—'}`}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="hidden md:table-cell px-3 md:px-5 py-3 md:py-4">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full font-mono text-[9px] font-semibold ${item._type === 'dynamic' ? 'bg-[#D6EDE8] text-[#1A6B5A]' : 'bg-[#EEF7F5] text-[#1A6B5A]'}`}>
                                  {item._type === 'dynamic' ? 'Plantilla' : 'Tradicional'}
                                </span>
                              </td>
                              <td className="px-3 md:px-5 py-3 md:py-4">
                                {item._type === 'dynamic' ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e6f4ee] text-[#1a7a42] font-mono text-[9px] md:text-[10px] font-semibold">
                                    <span className="w-1 h-1 rounded-full bg-[#1a7a42]"></span>
                                    Completado
                                  </span>
                                ) : item.estado === 'completado' ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e6f4ee] text-[#1a7a42] font-mono text-[9px] md:text-[10px] font-semibold">
                                    <span className="w-1 h-1 rounded-full bg-[#1a7a42]"></span>
                                    Completado
                                  </span>
                                ) : item.estado === 'en_curso' ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D6EDE8] text-[#1A6B5A] font-mono text-[9px] md:text-[10px] font-semibold">
                                    <span className="w-1 h-1 rounded-full bg-[#1A6B5A]"></span>
                                    En curso
                                  </span>
                                ) : item.estado === 'en_pausa' ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FFF4E0] text-[#B86800] font-mono text-[9px] md:text-[10px] font-semibold">
                                    <span className="w-1 h-1 rounded-full bg-[#B86800]"></span>
                                    En pausa
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EDECEA] text-[#767269] font-mono text-[9px] md:text-[10px] font-semibold border border-[#D0CEC8]">
                                    <span className="w-1 h-1 rounded-full bg-[#767269]"></span>
                                    {item.estado}
                                  </span>
                                )}
                              </td>
                              <td className="hidden md:table-cell px-3 md:px-5 py-3 md:py-4 font-mono text-[11px] text-[#9E9B94]">{(item.created_at || item.creado_en)?.slice(0, 10)}</td>
                              <td className="px-3 md:px-5 py-3 md:py-4">
                                <div className="flex items-center gap-1.5">
                                  <button onClick={e => { e.stopPropagation(); navigate(item._type === 'dynamic' ? `/report/${item.id}?type=dynamic` : `/report/${item.id}`); }} className="material-symbols-outlined text-lg md:text-xl text-[#9E9B94] hover:text-[#1A6B5A] transition-colors p-1" title="Ver detalle">visibility</button>
                                  <button onClick={e => { e.stopPropagation(); handleDownload(item); }} className="material-symbols-outlined text-lg md:text-xl text-[#9E9B94] hover:text-[#1A6B5A] transition-colors p-1" title="Descargar PDF">download</button>
                                  <button onClick={e => { e.stopPropagation(); handleDelete(item.id, item._type); }} className="material-symbols-outlined text-lg md:text-xl text-[#9E9B94] hover:text-[#C93535] transition-colors p-1" title="Eliminar">delete</button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            )}
          </div>
        </main>
      </div>

      {hasActiveTemplates && (
        <button
          onClick={() => navigate('/report/create')}
          className="md:hidden fixed bottom-6 right-6 w-14 h-14 bg-[#1A6B5A] text-white rounded-full shadow-xl flex items-center justify-center active:scale-90 transition-transform z-50"
        >
          <span className="material-symbols-outlined text-2xl">add</span>
        </button>
      )}
    </div>
  );
};

export default Dashboard;
