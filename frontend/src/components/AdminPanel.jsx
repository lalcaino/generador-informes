import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { adminAPI, authAPI, templatesAPI, dynamicReportsAPI, downloadBlob } from '../api';

const SORT_OPTIONS = [
  { value: 'recent', label: 'Más reciente' },
  { value: 'oldest', label: 'Más antiguo' },
  { value: 'name_asc', label: 'Nombre A-Z' },
  { value: 'name_desc', label: 'Nombre Z-A' },
];

const FIELD_TYPES = [
  { value: 'text', label: 'Texto' },
  { value: 'textarea', label: 'Texto largo' },
  { value: 'number', label: 'Número' },
  { value: 'date', label: 'Fecha' },
  { value: 'email', label: 'Email' },
  { value: 'select', label: 'Selección' },
  { value: 'image', label: 'Imagen' },
  { value: 'repeat_group', label: 'Grupo repetible' },
];

const SUB_FIELD_TYPES = FIELD_TYPES.filter(ft => ft.value !== 'repeat_group');
const EMPTY_SUB_FIELD = { key: '', label: '', type: 'text', required: false, options: [] };

const EMPTY_FIELD = { key: '', label: '', type: 'text', required: false, order: 1, placeholder: '', options: [] };

const AdminPanel = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('reports');
  const [user, setUser] = useState(null);
  const [showLogout, setShowLogout] = useState(false);
  const logoutRef = useRef(null);

  const [reports, setReports] = useState([]);
  const [dynamicReports, setDynamicReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ username: '', estado: '', fecha: '' });
  const [sortBy, setSortBy] = useState('recent');
  const [selected, setSelected] = useState(new Set());
  const [selectAll, setSelectAll] = useState(false);

  const [templates, setTemplates] = useState([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);
  const [showTemplateForm, setShowTemplateForm] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [templateForm, setTemplateForm] = useState({ name: '', description: '', fields: [], is_active: false });

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [tradRes, dynRes] = await Promise.all([
        adminAPI.list(),
        dynamicReportsAPI.adminList().catch(() => ({ data: [] })),
      ]);
      setReports(tradRes.data);
      setDynamicReports(dynRes.data);
    } catch (err) {
      if (err.response?.status === 401) return navigate('/login');
      if (err.response?.status === 403) return navigate('/dashboard');
      setError('Error al cargar informes');
    } finally {
      setLoading(false);
    }
  };

  const fetchTemplates = async () => {
    setTemplatesLoading(true);
    try {
      const res = await templatesAPI.adminList();
      setTemplates(res.data);
    } catch { } finally {
      setTemplatesLoading(false);
    }
  };

  useEffect(() => { fetchAll(); }, []);
  useEffect(() => { fetchTemplates(); }, []);

  useEffect(() => {
    authAPI.me().then(res => setUser(res.data)).catch(() => {});
  }, []);

  useEffect(() => {
    const handleClick = (e) => {
      if (logoutRef.current && !logoutRef.current.contains(e.target)) setShowLogout(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const getName = (item) => item._type === 'dynamic' ? (item.template_name || '') : (item.nombre_proyecto || '');
  const getDate = (item) => new Date(item.created_at || item.creado_en || 0);

  const allItems = [
    ...reports.map(r => ({ ...r, _type: 'traditional' })),
    ...dynamicReports.map(r => ({ ...r, _type: 'dynamic' })),
  ].sort((a, b) => {
    switch (sortBy) {
      case 'oldest': return getDate(a) - getDate(b);
      case 'name_asc': return getName(a).localeCompare(getName(b));
      case 'name_desc': return getName(b).localeCompare(getName(a));
      default: return getDate(b) - getDate(a);
    }
  });

  const filtered = allItems.filter(r => {
    if (filters.username && !((r.username || r._username || '')).toLowerCase().includes(filters.username.toLowerCase())) return false;
    if (filters.estado && r._type === 'traditional' && r.estado !== filters.estado) return false;
    if (filters.estado && r._type === 'dynamic') return false;
    if (filters.fecha) {
      const d = (r.created_at || r.creado_en)?.slice(0, 10);
      if (d !== filters.fecha) return false;
    }
    return true;
  });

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
      setSelected(new Set(filtered.map(i => `${i._type}-${i.id}`)));
      setSelectAll(true);
    }
  };

  useEffect(() => {
    setSelectAll(filtered.length > 0 && selected.size === filtered.length);
  }, [selected, filtered.length]);

  const handleDownload = async (item) => {
    try {
      if (item._type === 'dynamic') {
        const res = await dynamicReportsAPI.adminDownloadPDF(item.id);
        downloadBlob(res.data, `${item.template_name || 'reporte'}_${item.id}.pdf`);
      } else {
        const res = await adminAPI.downloadPDF(item.id);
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

  const handleDeleteDynamic = async (id) => {
    if (!window.confirm('¿Eliminar esta respuesta de plantilla?')) return;
    try {
      await dynamicReportsAPI.adminDelete(id);
      fetchAll();
    } catch { }
  };

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('is_staff');
    navigate('/login');
  };

  const addField = () => {
    setTemplateForm(prev => ({
      ...prev,
      fields: [...prev.fields, { ...EMPTY_FIELD, order: prev.fields.length + 1 }],
    }));
  };

  const removeField = (index) => {
    setTemplateForm(prev => {
      const fields = prev.fields.filter((_, i) => i !== index).map((f, i) => ({ ...f, order: i + 1 }));
      return { ...prev, fields };
    });
  };

  const updateField = (index, key, value) => {
    setTemplateForm(prev => {
      const fields = [...prev.fields];
      fields[index] = { ...fields[index], [key]: value };
      return { ...prev, fields };
    });
  };

  const moveField = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= templateForm.fields.length) return;
    setTemplateForm(prev => {
      const fields = [...prev.fields];
      [fields[index], fields[target]] = [fields[target], fields[index]];
      return { ...prev, fields: fields.map((f, i) => ({ ...f, order: i + 1 })) };
    });
  };

  const generateKey = (label) => {
    return label.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || `campo_${Date.now()}`;
  };

  const addSubField = (fieldIndex) => {
    setTemplateForm(prev => {
      const fields = [...prev.fields];
      const parent = { ...fields[fieldIndex] };
      parent.repeat_fields = [...(parent.repeat_fields || []), { ...EMPTY_SUB_FIELD }];
      fields[fieldIndex] = parent;
      return { ...prev, fields };
    });
  };

  const removeSubField = (fieldIndex, subIndex) => {
    setTemplateForm(prev => {
      const fields = [...prev.fields];
      const parent = { ...fields[fieldIndex] };
      parent.repeat_fields = (parent.repeat_fields || []).filter((_, i) => i !== subIndex);
      fields[fieldIndex] = parent;
      return { ...prev, fields };
    });
  };

  const updateSubField = (fieldIndex, subIndex, key, value) => {
    setTemplateForm(prev => {
      const fields = [...prev.fields];
      const parent = { ...fields[fieldIndex] };
      const subs = [...(parent.repeat_fields || [])];
      subs[subIndex] = { ...subs[subIndex], [key]: value };
      parent.repeat_fields = subs;
      fields[fieldIndex] = parent;
      return { ...prev, fields };
    });
  };

  const moveSubField = (fieldIndex, subIndex, direction) => {
    const target = subIndex + direction;
    setTemplateForm(prev => {
      const fields = [...prev.fields];
      const parent = { ...fields[fieldIndex] };
      const subs = [...(parent.repeat_fields || [])];
      if (target < 0 || target >= subs.length) return prev;
      [subs[subIndex], subs[target]] = [subs[target], subs[subIndex]];
      parent.repeat_fields = subs;
      fields[fieldIndex] = parent;
      return { ...prev, fields };
    });
  };

  const handleSaveTemplate = async () => {
    if (!templateForm.name.trim()) return;
    const fields = templateForm.fields.map(f => {
      const clean = { ...f, key: f.key || generateKey(f.label) };
      if (clean.type === 'repeat_group') {
        clean.repeat_fields = clean.repeat_fields?.map(sf => ({
          ...sf,
          key: sf.key || generateKey(sf.label),
        })) || [];
      }
      return clean;
    });
    const payload = { ...templateForm, fields };
    try {
      if (editingTemplate) {
        await templatesAPI.adminUpdate(editingTemplate.id, payload);
      } else {
        await templatesAPI.adminCreate(payload);
      }
      setShowTemplateForm(false);
      setEditingTemplate(null);
      setTemplateForm({ name: '', description: '', fields: [], is_active: false });
      fetchTemplates();
    } catch (err) {
      alert('Error al guardar plantilla');
    }
  };

  const handleEditTemplate = (t) => {
    setEditingTemplate(t);
    setTemplateForm({ name: t.name, description: t.description, fields: t.fields || [], is_active: t.is_active });
    setShowTemplateForm(true);
  };

  const handleToggleActive = async (t) => {
    try {
      await templatesAPI.adminUpdate(t.id, { ...t, is_active: !t.is_active });
      fetchTemplates();
    } catch { }
  };

  const handleDeleteTemplate = async (id) => {
    if (!window.confirm('¿Eliminar esta plantilla?')) return;
    try {
      await templatesAPI.adminDelete(id);
      fetchTemplates();
    } catch { }
  };

  const TABS = [
    { id: 'reports', label: 'Reportes', icon: 'description' },
    { id: 'templates', label: 'Plantillas', icon: 'view_quilt' },
    { id: 'dynamic', label: 'Respuestas', icon: 'dynamic_feed' },
  ];

  return (
    <div className="bg-[#FAFAF8] min-h-screen">
      <header className="flex items-center justify-between px-4 md:px-10 py-3 bg-white/92 backdrop-blur-md border-b border-[#E0DED8]">
        <div className="flex items-center gap-2 md:gap-4">
          <button onClick={() => navigate('/dashboard')} className="material-symbols-outlined text-[#9E9B94] hover:text-[#1A6B5A] transition-colors">arrow_back</button>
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
        <div className="flex items-center gap-4 md:gap-6">
          <button onClick={() => navigate('/dashboard')} className="hidden md:block font-mono text-[11px] tracking-wider text-[#9E9B94] hover:text-[#1A6B5A] transition-colors">Dashboard</button>
          <div className="relative" ref={logoutRef}>
            <button onClick={() => setShowLogout(!showLogout)} className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-[#D6EDE8] flex items-center justify-center text-[#1A6B5A] font-bold cursor-pointer hover:opacity-80 text-sm md:text-base">A</button>
            {showLogout && (
              <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-[#E0DED8] rounded-lg shadow-xl overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-[#E0DED8]">
                  <p className="text-sm text-[#1C1B18] font-semibold">{user ? `${user.first_name} ${user.last_name}`.trim() || user.username : '...'}</p>
                  <p className="text-xs text-[#767269]">{user?.email || ''}</p>
                </div>
                <button onClick={handleLogout} className="w-full flex items-center gap-3 px-5 py-3.5 text-[#1C1B18] hover:bg-[#F4F3EE] transition-colors font-sans text-sm">
                  <span className="material-symbols-outlined text-[#9E9B94] text-lg">logout</span>
                  Cerrar sesión
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex gap-1 px-4 md:px-10 pt-4 md:pt-6 border-b border-[#E0DED8] overflow-x-auto scrollbar-hidden">
        {TABS.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`flex items-center gap-1 md:gap-2 px-3 md:px-5 py-3 rounded-t-lg text-[11px] md:text-[12px] font-semibold whitespace-nowrap transition-all font-sans ${
              activeTab === tab.id
                ? 'bg-white text-[#1A6B5A] border-b-2 border-[#1A6B5A]'
                : 'text-[#9E9B94] hover:text-[#1C1B18] hover:bg-[#F4F3EE]'
            }`}
          >
            <span className="material-symbols-outlined text-lg">{tab.icon}</span>
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      <main className="max-w-7xl mx-auto px-4 md:px-10 py-6">
        {activeTab === 'reports' && (
          <>
            <div className="flex flex-col md:flex-row md:justify-between md:items-end mb-6">
              <div>
                <h1 className="font-sans text-[28px] md:text-[32px] font-semibold text-[#1C1B18] mb-1">Todos los Informes</h1>
                <p className="text-sm text-[#767269]">{allItems.length} informes en total ({reports.length} tradicionales, {dynamicReports.length} plantillas)</p>
              </div>
              <div className="flex items-center gap-3 mt-3 md:mt-0">
                <select value={sortBy} onChange={e => setSortBy(e.target.value)} className="bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3 py-2 text-xs md:text-sm font-sans">
                  {SORT_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </div>
            </div>

            <div className="bg-white border border-[#E0DED8] rounded-lg p-4 md:p-5 mb-6">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-3 md:gap-4">
                <div>
                  <label className="font-mono text-[9px] md:text-[10px] font-semibold uppercase tracking-widest text-[#767269] block mb-1">Creado por</label>
                  <input className="w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3.5 py-2.5 text-sm transition-all placeholder:text-[#9E9B94]" placeholder="Usuario..." value={filters.username} onChange={e => setFilters(f => ({ ...f, username: e.target.value }))} />
                </div>
                <div>
                  <label className="font-mono text-[9px] md:text-[10px] font-semibold uppercase tracking-widest text-[#767269] block mb-1">Estado</label>
                  <select className="w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3.5 py-2.5 text-sm transition-all" value={filters.estado} onChange={e => setFilters(f => ({ ...f, estado: e.target.value }))}>
                    <option value="">Todos</option>
                    <option value="planificacion">Planificación</option>
                    <option value="en_curso">En curso</option>
                    <option value="completado">Completado</option>
                    <option value="en_pausa">En pausa</option>
                  </select>
                </div>
                <div>
                  <label className="font-mono text-[9px] md:text-[10px] font-semibold uppercase tracking-widest text-[#767269] block mb-1">Fecha de creación</label>
                  <input className="w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3.5 py-2.5 text-sm transition-all" type="date" value={filters.fecha} onChange={e => setFilters(f => ({ ...f, fecha: e.target.value }))} />
                </div>
                <div className="flex items-end">
                  <button onClick={() => setFilters({ username: '', estado: '', fecha: '' })} className="w-full py-2.5 rounded-lg border border-[#D0CEC8] text-[#767269] text-sm font-semibold hover:bg-[#F4F3EE] transition-colors">Limpiar filtros</button>
                </div>
              </div>
            </div>

            {error && <div className="mb-4 p-4 bg-white border border-[#E0DED8] rounded-lg"><p className="text-[#C93535] text-sm">{error}</p></div>}

            <div className="flex items-center gap-3 mb-4">
              {selected.size > 0 && (
                <button onClick={handleDownloadSelected} className="flex items-center gap-1.5 bg-[#D6EDE8] text-[#1A6B5A] px-4 py-2 rounded-lg text-sm font-semibold hover:bg-[#EEF7F5] transition-colors">
                  <span className="material-symbols-outlined text-lg">file_download</span>
                  Descargar seleccionados ({selected.size})
                </button>
              )}
            </div>

            {loading ? (
              <div className="bg-white border border-[#E0DED8] rounded-lg p-8 flex items-center justify-center">
                <div className="animate-spin rounded-full border-4 border-[#1A6B5A]/30 border-t-[#1A6B5A] h-10 w-10"></div>
              </div>
            ) : (
              <div className="bg-white border border-[#E0DED8] rounded-lg overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left">
                    <thead>
                      <tr className="bg-[#F4F3EE]">
                        <th className="px-2 md:px-4 py-2 md:py-3 w-8 md:w-12">
                          <input type="checkbox" className="rounded border-[#D0CEC8] text-[#1A6B5A] focus:ring-[#1A6B5A]" checked={selectAll} onChange={toggleSelectAll} />
                        </th>
                        <th className="px-3 md:px-5 py-2 md:py-3 font-mono text-[9px] md:text-[10px] uppercase tracking-widest text-[#767269] font-semibold">Título</th>
                        <th className="hidden md:table-cell px-3 md:px-5 py-2 md:py-3 font-mono text-[9px] md:text-[10px] uppercase tracking-widest text-[#767269] font-semibold">Tipo</th>
                        <th className="hidden md:table-cell px-3 md:px-5 py-2 md:py-3 font-mono text-[9px] md:text-[10px] uppercase tracking-widest text-[#767269] font-semibold">Creado por</th>
                        <th className="px-3 md:px-5 py-2 md:py-3 font-mono text-[9px] md:text-[10px] uppercase tracking-widest text-[#767269] font-semibold">Estado</th>
                        <th className="px-3 md:px-5 py-2 md:py-3 font-mono text-[9px] md:text-[10px] uppercase tracking-widest text-[#767269] font-semibold">Acciones</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E0DED8]">
                      {filtered.length === 0 ? (
                        <tr><td colSpan={6} className="px-3 md:px-5 py-6 md:py-10 text-center text-sm text-[#767269]">No se encontraron informes</td></tr>
                      ) : (
                        filtered.map(r => {
                          const key = `${r._type}-${r.id}`;
                          return (
                            <tr key={key} className={`hover:bg-[#F4F3EE] transition-colors cursor-pointer ${selected.has(key) ? 'bg-[#EEF7F5]' : ''}`} onClick={() => navigate(r._type === 'dynamic' ? `/admin/report/${r.id}?type=dynamic` : `/admin/report/${r.id}`)}>
                              <td className="px-2 md:px-4 py-3 md:py-4" onClick={e => e.stopPropagation()}>
                                <input type="checkbox" className="rounded border-[#D0CEC8] text-[#1A6B5A] focus:ring-[#1A6B5A]" checked={selected.has(key)} onChange={() => toggleSelect(key)} />
                              </td>
                              <td className="px-3 md:px-5 py-3 md:py-4">
                                <div className="flex items-center gap-2 md:gap-3">
                                  <div className={`w-8 h-8 md:w-9 md:h-9 rounded-lg flex items-center justify-center ${r._type === 'dynamic' ? 'bg-[#D6EDE8]' : 'bg-[#EEF7F5]'}`}>
                                    <span className={`material-symbols-outlined text-lg md:text-xl ${r._type === 'dynamic' ? 'text-[#2A8A72]' : 'text-[#1A6B5A]'}`}>
                                      {r._type === 'dynamic' ? 'view_quilt' : 'description'}
                                    </span>
                                  </div>
                                  <div>
                                    <p className="text-sm text-[#1C1B18]">{r._type === 'dynamic' ? (r.template_name || 'Plantilla') : r.nombre_proyecto}</p>
                                    <p className="font-mono text-[10px] text-[#9E9B94]">{r._type === 'dynamic' ? r.username : (r.responsable || '—')}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="hidden md:table-cell px-3 md:px-5 py-3 md:py-4">
                                <span className={`inline-flex items-center px-2 py-0.5 rounded-full font-mono text-[9px] font-semibold ${r._type === 'dynamic' ? 'bg-[#D6EDE8] text-[#1A6B5A]' : 'bg-[#EEF7F5] text-[#1A6B5A]'}`}>
                                  {r._type === 'dynamic' ? 'Plantilla' : 'Tradicional'}
                                </span>
                              </td>
                              <td className="hidden md:table-cell px-3 md:px-5 py-3 md:py-4 font-mono text-[11px] text-[#9E9B94]">{r.username || (r._username) || '—'}</td>
                              <td className="px-3 md:px-5 py-3 md:py-4">
                                {r._type === 'dynamic' ? (
                                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#e6f4ee] text-[#1a7a42] font-mono text-[9px] md:text-[10px] font-semibold">
                                    <span className="w-1 h-1 rounded-full bg-[#1a7a42]"></span>
                                    Completado
                                  </span>
                                ) : (
                                  <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-mono text-[9px] md:text-[10px] font-semibold ${
                                    r.estado === 'completado' ? 'bg-[#e6f4ee] text-[#1a7a42]' :
                                    r.estado === 'en_curso' ? 'bg-[#D6EDE8] text-[#1A6B5A]' :
                                    r.estado === 'en_pausa' ? 'bg-[#FFF4E0] text-[#B86800]' :
                                    'bg-[#EDECEA] text-[#767269] border border-[#D0CEC8]'
                                  }`}>
                                    <span className="w-1 h-1 rounded-full bg-current"></span>
                                    {r.estado === 'planificacion' ? 'Planificación' : r.estado === 'en_curso' ? 'En curso' : r.estado === 'completado' ? 'Completado' : r.estado}
                                  </span>
                                )}
                              </td>
                              <td className="px-3 md:px-5 py-3 md:py-4">
                                <div className="flex items-center gap-1.5">
                                  <button onClick={e => { e.stopPropagation(); navigate(r._type === 'dynamic' ? `/admin/report/${r.id}?type=dynamic` : `/admin/report/${r.id}`); }} className="material-symbols-outlined text-lg md:text-xl text-[#9E9B94] hover:text-[#1A6B5A] transition-colors p-1" title="Ver detalle">visibility</button>
                                  <button onClick={e => { e.stopPropagation(); handleDownload(r); }} className="material-symbols-outlined text-lg md:text-xl text-[#9E9B94] hover:text-[#1A6B5A] transition-colors p-1" title="Descargar PDF">download</button>
                                  {r._type === 'dynamic' && (
                                    <button onClick={e => { e.stopPropagation(); handleDeleteDynamic(r.id); }} className="material-symbols-outlined text-lg md:text-xl text-[#9E9B94] hover:text-[#C93535] transition-colors p-1" title="Eliminar">delete</button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                  {selected.size > 0 && (
                    <div className="p-4 border-t border-[#E0DED8] flex items-center gap-3">
                      <button onClick={handleDownloadSelected} className="flex items-center gap-1.5 bg-[#D6EDE8] text-[#1A6B5A] px-4 py-2 rounded-lg text-sm font-semibold hover:bg-[#EEF7F5] transition-colors">
                        <span className="material-symbols-outlined text-lg">file_download</span>
                        Descargar seleccionados ({selected.size})
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'templates' && (
          <>
            <div className="flex justify-between items-center mb-6">
              <div>
                <h1 className="font-sans text-[28px] md:text-[32px] font-semibold text-[#1C1B18] mb-1">Plantillas</h1>
                <p className="text-sm text-[#767269]">Crea y gestiona plantillas de informes dinámicos</p>
              </div>
              <button onClick={() => { setEditingTemplate(null); setTemplateForm({ name: '', description: '', fields: [], is_active: false }); setShowTemplateForm(true); }} className="flex items-center gap-2 bg-[#1A6B5A] text-white px-4 md:px-5 py-2.5 rounded-lg text-sm font-semibold hover:bg-[#2A8A72] transition-all">
                <span className="material-symbols-outlined text-lg">add</span>
                Nueva Plantilla
              </button>
            </div>

            {templatesLoading ? (
              <div className="bg-white border border-[#E0DED8] rounded-lg p-8 flex items-center justify-center">
                <div className="animate-spin rounded-full border-4 border-[#1A6B5A]/30 border-t-[#1A6B5A] h-10 w-10"></div>
              </div>
            ) : templates.length === 0 && !showTemplateForm ? (
              <div className="bg-white border border-[#E0DED8] rounded-lg p-8 md:p-12 text-center">
                <span className="material-symbols-outlined text-5xl text-[#9E9B94] mb-4">view_quilt</span>
                <p className="text-[#767269] text-sm">No hay plantillas todavía. ¡Crea la primera!</p>
              </div>
            ) : (
              <div className="space-y-3 md:space-y-4">
                {templates.map(t => (
                  <div key={t.id} className="bg-white border border-[#E0DED8] rounded-lg p-4 md:p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-3 mb-1">
                          <h3 className="font-sans text-[16px] font-semibold text-[#1C1B18] truncate">{t.name}</h3>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded-full font-mono text-[9px] font-semibold ${t.is_active ? 'bg-[#e6f4ee] text-[#1a7a42]' : 'bg-[#EDECEA] text-[#767269] border border-[#D0CEC8]'}`}>
                            {t.is_active ? 'Activa' : 'Inactiva'}
                          </span>
                        </div>
                        <p className="font-mono text-[10px] text-[#9E9B94] mb-1">{t.description || 'Sin descripción'}</p>
                        <p className="font-mono text-[9px] text-[#9E9B94]">{t.fields?.length || 0} campos — Creada {t.created_at?.slice(0, 10)}</p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button onClick={() => handleToggleActive(t)} className={`p-2 rounded-lg transition-colors ${t.is_active ? 'text-[#1A6B5A] hover:bg-[#D6EDE8]' : 'text-[#9E9B94] hover:bg-[#F4F3EE]'}`} title={t.is_active ? 'Desactivar' : 'Activar'}>
                          <span className="material-symbols-outlined text-lg">{t.is_active ? 'toggle_on' : 'toggle_off'}</span>
                        </button>
                        <button onClick={() => handleEditTemplate(t)} className="p-2 rounded-lg text-[#9E9B94] hover:bg-[#F4F3EE] transition-colors">
                          <span className="material-symbols-outlined text-lg">edit</span>
                        </button>
                        <button onClick={() => handleDeleteTemplate(t.id)} className="p-2 rounded-lg text-[#9E9B94] hover:bg-[#F4F3EE] hover:text-[#C93535] transition-colors">
                          <span className="material-symbols-outlined text-lg">delete</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {showTemplateForm && (
              <div className="fixed inset-0 z-50 flex items-start md:items-center justify-center p-4 bg-black/40 overflow-y-auto" onClick={() => setShowTemplateForm(false)}>
                <div className="w-full max-w-2xl bg-white border border-[#E0DED8] rounded-lg p-6 md:p-8 shadow-xl my-8" onClick={e => e.stopPropagation()}>
                  <div className="flex justify-between items-center mb-6">
                    <h2 className="font-sans text-[18px] font-semibold text-[#1C1B18]">{editingTemplate ? 'Editar Plantilla' : 'Nueva Plantilla'}</h2>
                    <button onClick={() => setShowTemplateForm(false)} className="material-symbols-outlined text-[#9E9B94] hover:text-[#1C1B18]">close</button>
                  </div>

                  <div className="space-y-4 mb-6">
                    <div>
                      <label className="font-mono text-[9px] tracking-widest uppercase text-[#767269] block mb-1">Nombre</label>
                      <input className="w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3.5 py-2.5 text-sm" placeholder="Ej. Informe Técnico" value={templateForm.name} onChange={e => setTemplateForm(prev => ({ ...prev, name: e.target.value }))} />
                    </div>
                    <div>
                      <label className="font-mono text-[9px] tracking-widest uppercase text-[#767269] block mb-1">Descripción</label>
                      <textarea className="w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3.5 py-2.5 text-sm resize-none" rows="2" placeholder="Descripción opcional..." value={templateForm.description} onChange={e => setTemplateForm(prev => ({ ...prev, description: e.target.value }))} />
                    </div>
                    <label className="flex items-center gap-3">
                      <input type="checkbox" className="rounded border-[#D0CEC8] text-[#1A6B5A] focus:ring-[#1A6B5A]" checked={templateForm.is_active} onChange={e => setTemplateForm(prev => ({ ...prev, is_active: e.target.checked }))} />
                      <span className="text-sm text-[#1C1B18]">Habilitar plantilla para usuarios</span>
                    </label>
                  </div>

                  <div className="mb-6">
                    <div className="flex justify-between items-center mb-3">
                      <h3 className="text-sm font-semibold text-[#1C1B18]">Campos del formulario</h3>
                      <button onClick={addField} className="flex items-center gap-1 text-[#1A6B5A] text-sm font-semibold hover:underline">
                        <span className="material-symbols-outlined text-lg">add</span>
                        Agregar campo
                      </button>
                    </div>

                    {templateForm.fields.length === 0 ? (
                      <p className="text-xs text-[#9E9B94] py-4 text-center">Agregá campos para construir el formulario</p>
                    ) : (
                      <div className="space-y-3">
                        {templateForm.fields.map((field, i) => (
                          <div key={i} className="bg-[#F4F3EE] rounded-lg p-4 border border-[#E0DED8]">
                            <div className="flex items-center justify-between mb-3">
                              <span className="font-mono text-[9px] tracking-widest uppercase text-[#767269]">Campo {i + 1}</span>
                              <div className="flex items-center gap-1">
                                <button onClick={() => moveField(i, -1)} disabled={i === 0} className={`p-1 rounded ${i === 0 ? 'opacity-30' : 'hover:bg-white'}`}>
                                  <span className="material-symbols-outlined text-lg text-[#9E9B94]">arrow_upward</span>
                                </button>
                                <button onClick={() => moveField(i, 1)} disabled={i === templateForm.fields.length - 1} className={`p-1 rounded ${i === templateForm.fields.length - 1 ? 'opacity-30' : 'hover:bg-white'}`}>
                                  <span className="material-symbols-outlined text-lg text-[#9E9B94]">arrow_downward</span>
                                </button>
                                <button onClick={() => removeField(i)} className="p-1 rounded hover:bg-white text-[#C93535]">
                                  <span className="material-symbols-outlined text-lg">remove_circle</span>
                                </button>
                              </div>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                              <div>
                                <label className="font-mono text-[8px] tracking-widest uppercase text-[#767269] block mb-1">Label</label>
                                <input className="w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3 py-2 text-sm" placeholder="Nombre del campo" value={field.label} onChange={e => updateField(i, 'label', e.target.value)} />
                              </div>
                              <div>
                                <label className="font-mono text-[8px] tracking-widest uppercase text-[#767269] block mb-1">Tipo</label>
                                <select className="w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3 py-2 text-sm" value={field.type} onChange={e => updateField(i, 'type', e.target.value)}>
                                  {FIELD_TYPES.map(ft => <option key={ft.value} value={ft.value}>{ft.label}</option>)}
                                </select>
                              </div>
                              <div className="col-span-2">
                                <label className="font-mono text-[8px] tracking-widest uppercase text-[#767269] block mb-1">Placeholder</label>
                                <input className="w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3 py-2 text-sm" placeholder="Texto de ayuda..." value={field.placeholder || ''} onChange={e => updateField(i, 'placeholder', e.target.value)} />
                              </div>
                              {field.type === 'select' && (
                                <div className="col-span-2">
                                  <label className="font-mono text-[8px] tracking-widest uppercase text-[#767269] block mb-1">Opciones (separadas por coma)</label>
                                  <input className="w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3 py-2 text-sm" placeholder="opción 1, opción 2, opción 3" value={(field.options || []).join(', ')} onChange={e => updateField(i, 'options', e.target.value.split(',').map(s => s.trim()).filter(Boolean))} />
                                </div>
                              )}
                              {field.type === 'repeat_group' && (
                                <div className="col-span-2 space-y-3 p-3 rounded-lg bg-white border border-[#E0DED8]">
                                  <div>
                                    <label className="font-mono text-[8px] tracking-widest uppercase text-[#767269] block mb-1">Campo que define la cantidad (key)</label>
                                    <input className="w-full bg-[#F4F3EE] border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3 py-2 text-sm" placeholder="ej: cantidad_mascotas" value={field.repeat_count_field || ''} onChange={e => updateField(i, 'repeat_count_field', e.target.value)} />
                                    <p className="font-mono text-[8px] text-[#9E9B94] mt-1">Key del campo numérico que controla cuántas veces se repite este grupo.</p>
                                  </div>
                                  <div className="flex items-center justify-between">
                                    <label className="font-mono text-[8px] tracking-widest uppercase text-[#767269] block">Campos hijos</label>
                                    <button onClick={() => addSubField(i)} className="flex items-center gap-1 text-[#1A6B5A] text-[10px] font-semibold hover:underline">
                                      <span className="material-symbols-outlined text-sm">add</span>
                                      Agregar sub-campo
                                    </button>
                                  </div>
                                  {(field.repeat_fields || []).length === 0 ? (
                                    <p className="font-mono text-[9px] text-[#9E9B94] italic">Sin sub-campos todavía. Agregá al menos uno.</p>
                                  ) : (
                                    <div className="space-y-2">
                                      {(field.repeat_fields || []).map((sf, si) => (
                                        <div key={si} className="bg-[#F4F3EE] rounded-lg p-3 border border-[#E0DED8]">
                                          <div className="flex items-center justify-between mb-2">
                                            <span className="font-mono text-[8px] tracking-widest uppercase text-[#767269]">Sub-campo {si + 1}</span>
                                            <div className="flex items-center gap-0.5">
                                              <button onClick={() => moveSubField(i, si, -1)} disabled={si === 0} className={`p-0.5 rounded ${si === 0 ? 'opacity-30' : 'hover:bg-white'}`}>
                                                <span className="material-symbols-outlined text-sm text-[#9E9B94]">arrow_upward</span>
                                              </button>
                                              <button onClick={() => moveSubField(i, si, 1)} disabled={si === (field.repeat_fields || []).length - 1} className={`p-0.5 rounded ${si === (field.repeat_fields || []).length - 1 ? 'opacity-30' : 'hover:bg-white'}`}>
                                                <span className="material-symbols-outlined text-sm text-[#9E9B94]">arrow_downward</span>
                                              </button>
                                              <button onClick={() => removeSubField(i, si)} className="p-0.5 rounded hover:bg-white text-[#C93535]">
                                                <span className="material-symbols-outlined text-sm">remove_circle</span>
                                              </button>
                                            </div>
                                          </div>
                                          <div className="grid grid-cols-2 gap-2">
                                            <div>
                                              <label className="font-mono text-[7px] tracking-widest uppercase text-[#767269] block mb-0.5">Label</label>
                                              <input className="w-full bg-white border border-[#D0CEC8]/50 text-[#1C1B18] rounded-lg px-2 py-1.5 text-[11px]" placeholder="Nombre" value={sf.label} onChange={e => updateSubField(i, si, 'label', e.target.value)} />
                                            </div>
                                            <div>
                                              <label className="font-mono text-[7px] tracking-widest uppercase text-[#767269] block mb-0.5">Tipo</label>
                                              <select className="w-full bg-white border border-[#D0CEC8]/50 text-[#1C1B18] rounded-lg px-2 py-1.5 text-[11px]" value={sf.type} onChange={e => updateSubField(i, si, 'type', e.target.value)}>
                                                {SUB_FIELD_TYPES.map(ft => <option key={ft.value} value={ft.value}>{ft.label}</option>)}
                                              </select>
                                            </div>
                                            {sf.type === 'select' && (
                                              <div className="col-span-2">
                                                <label className="font-mono text-[7px] tracking-widest uppercase text-[#767269] block mb-0.5">Opciones (separadas por coma)</label>
                                                <input className="w-full bg-white border border-[#D0CEC8]/50 text-[#1C1B18] rounded-lg px-2 py-1.5 text-[11px]" placeholder="op1, op2, op3" value={(sf.options || []).join(', ')} onChange={e => updateSubField(i, si, 'options', e.target.value.split(',').map(s => s.trim()).filter(Boolean))} />
                                              </div>
                                            )}
                                            <label className="flex items-center gap-1.5 col-span-2">
                                              <input type="checkbox" className="rounded border-[#D0CEC8] text-[#1A6B5A] focus:ring-[#1A6B5A] scale-75" checked={sf.required || false} onChange={e => updateSubField(i, si, 'required', e.target.checked)} />
                                              <span className="text-[10px] text-[#1C1B18]">Obligatorio</span>
                                            </label>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  )}
                                </div>
                              )}
                              <label className="flex items-center gap-2 col-span-2">
                                <input type="checkbox" className="rounded border-[#D0CEC8] text-[#1A6B5A] focus:ring-[#1A6B5A]" checked={field.required || false} onChange={e => updateField(i, 'required', e.target.checked)} />
                                <span className="text-sm text-[#1C1B18]">Campo obligatorio</span>
                              </label>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex justify-end gap-3 pt-4 border-t border-[#E0DED8]">
                    <button onClick={() => setShowTemplateForm(false)} className="px-5 py-2.5 rounded-lg border border-[#D0CEC8] text-[#767269] text-sm font-semibold hover:bg-[#F4F3EE] transition-colors">Cancelar</button>
                    <button onClick={handleSaveTemplate} disabled={!templateForm.name.trim()} className="px-6 py-2.5 rounded-lg bg-[#1A6B5A] text-white text-sm font-semibold hover:bg-[#2A8A72] transition-all disabled:opacity-50">
                      {editingTemplate ? 'Guardar Cambios' : 'Crear Plantilla'}
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}

        {activeTab === 'dynamic' && (
          <DynamicReportsView />
        )}
      </main>
    </div>
  );
};

const DynamicReportsView = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    (async () => {
      try {
        const res = await dynamicReportsAPI.adminList();
        setReports(res.data);
      } catch { } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <>
      <div className="mb-6">
        <h1 className="font-sans text-[28px] md:text-[32px] font-semibold text-[#1C1B18] mb-1">Respuestas de Plantillas</h1>
        <p className="text-sm text-[#767269]">{reports.length} respuestas en total</p>
      </div>

      {loading ? (
        <div className="bg-white border border-[#E0DED8] rounded-lg p-8 flex items-center justify-center">
          <div className="animate-spin rounded-full border-4 border-[#1A6B5A]/30 border-t-[#1A6B5A] h-10 w-10"></div>
        </div>
      ) : reports.length === 0 ? (
        <div className="bg-white border border-[#E0DED8] rounded-lg p-8 md:p-12 text-center">
          <span className="material-symbols-outlined text-5xl text-[#9E9B94] mb-4">dynamic_feed</span>
          <p className="text-[#767269] text-sm">No hay respuestas aún</p>
        </div>
      ) : (
        <div className="bg-white border border-[#E0DED8] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-[#F4F3EE]">
                  <th className="px-3 md:px-5 py-2 md:py-3 font-mono text-[9px] md:text-[10px] uppercase tracking-widest text-[#767269] font-semibold">Plantilla</th>
                  <th className="hidden md:table-cell px-3 md:px-5 py-2 md:py-3 font-mono text-[9px] md:text-[10px] uppercase tracking-widest text-[#767269] font-semibold">Usuario</th>
                  <th className="px-3 md:px-5 py-2 md:py-3 font-mono text-[9px] md:text-[10px] uppercase tracking-widest text-[#767269] font-semibold">Fecha</th>
                  <th className="px-3 md:px-5 py-2 md:py-3 font-mono text-[9px] md:text-[10px] uppercase tracking-widest text-[#767269] font-semibold">Acción</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E0DED8]">
                {reports.map(r => (
                  <tr key={r.id} className="hover:bg-[#F4F3EE] transition-colors">
                    <td className="px-3 md:px-5 py-3 md:py-4">
                      <p className="text-sm text-[#1C1B18]">{r.template_name}</p>
                    </td>
                    <td className="hidden md:table-cell px-3 md:px-5 py-3 md:py-4 font-mono text-[11px] text-[#9E9B94]">{r.username}</td>
                    <td className="px-3 md:px-5 py-3 md:py-4 font-mono text-[11px] text-[#9E9B94]">{r.created_at?.slice(0, 10)}</td>
                    <td className="px-3 md:px-5 py-3 md:py-4">
                      <button onClick={() => navigate(`/report/${r.id}?type=dynamic`)} className="material-symbols-outlined text-lg md:text-xl text-[#9E9B94] hover:text-[#1A6B5A] transition-colors p-1">visibility</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
};

export default AdminPanel;
