import { useEffect, useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { reportsAPI, authAPI, templatesAPI, dynamicReportsAPI } from '../api';

const INITIAL_FORM = {
  nombre_proyecto: '',
  responsable: '',
  equipo: '',
  cliente: '',
  fecha_inicio: '',
  fecha_fin: '',
  descripcion: '',
  objetivo_general: '',
  objetivos_esp: '',
  estado: 'planificacion',
  porcentaje: 0,
  logros: '',
  pendientes: '',
  riesgos: '',
  mitigacion: '',
  presupuesto: 0,
  presupuesto_usado: 0,
  recursos_extra: '',
  conclusion: '',
  proximos_pasos: '',
  comentarios: '',
};

const STEPS = [
  { id: 0, name: 'Tipo de Informe' },
  { id: 1, name: 'Detalles del Proyecto' },
  { id: 2, name: 'Configuración' },
  { id: 3, name: 'Formato y Salida' },
];

const ReportForm = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [showLogout, setShowLogout] = useState(false);
  const logoutRef = useRef(null);

  const [currentStep, setCurrentStep] = useState(0);
  const [progress, setProgress] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState('');

  const [reportType, setReportType] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [templatesLoading, setTemplatesLoading] = useState(true);

  const [formData, setFormData] = useState(INITIAL_FORM);

  const [dynamicData, setDynamicData] = useState({});

  useEffect(() => {
    (async () => {
      try {
        const res = await templatesAPI.listActive();
        setTemplates(res.data);
      } catch { } finally {
        setTemplatesLoading(false);
      }
    })();
  }, []);

  useEffect(() => {
    const handleClick = (e) => {
      if (logoutRef.current && !logoutRef.current.contains(e.target)) setShowLogout(false);
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  useEffect(() => {
    authAPI.me().then(res => setUser(res.data)).catch(() => {});
  }, []);

  const handleLogout = () => {
    localStorage.removeItem('access_token');
    localStorage.removeItem('refresh_token');
    localStorage.removeItem('is_staff');
    navigate('/login');
  };

  const updateField = (field, value) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const updateDynamicField = (key, value) => {
    setDynamicData(prev => ({ ...prev, [key]: value }));
  };

  const totalSteps = reportType && typeof reportType === 'object' ? 1 : 3;

  const handleSelectType = (type) => {
    setReportType(type);
    if (type === 'traditional') {
      setCurrentStep(1);
      setProgress(33.33);
    } else {
      setCurrentStep(1);
      setProgress(100);
    }
  };

  const handleNext = () => {
    if (currentStep < 3) {
      const next = currentStep + 1;
      setCurrentStep(next);
      setProgress((next / 3) * 100);
    }
  };

  const handlePrev = () => {
    if (currentStep > 1) {
      const prev = currentStep - 1;
      setCurrentStep(prev);
      setProgress((prev / 3) * 100);
    }
  };

  const handleSubmitTraditional = async () => {
    setIsGenerating(true);
    setError('');

    const toDate = (v) => {
      if (!v) return new Date().toISOString().slice(0, 10);
      const d = new Date(v);
      return isNaN(d.getTime()) ? new Date().toISOString().slice(0, 10) : d.toISOString().slice(0, 10);
    };
    const payload = {
      ...formData,
      equipo: formData.equipo || 'Equipo principal',
      cliente: formData.cliente || 'Cliente general',
      fecha_inicio: toDate(formData.fecha_inicio),
      fecha_fin: toDate(formData.fecha_fin),
      objetivo_general: formData.objetivo_general || 'No especificado',
      objetivos_esp: formData.objetivos_esp || 'No especificado',
      logros: formData.logros || 'Sin logros registrados',
      pendientes: formData.pendientes || 'Sin pendientes',
      riesgos: formData.riesgos || 'Sin riesgos identificados',
      mitigacion: formData.mitigacion || 'Sin plan de mitigación',
      presupuesto: formData.presupuesto || 0,
      presupuesto_usado: formData.presupuesto_usado || 0,
      recursos_extra: formData.recursos_extra || 'Ninguno',
      conclusion: formData.conclusion || 'Pendiente de conclusión',
      proximos_pasos: formData.proximos_pasos || 'Revisar informe',
    };

    try {
      await reportsAPI.create(payload);
      navigate('/dashboard');
    } catch (err) {
      if (err.response?.status === 401) { navigate('/login'); return; }
      const data = err.response?.data;
      if (data) {
        const fields = Object.entries(data).map(([key, msgs]) => `${key}: ${Array.isArray(msgs) ? msgs.join(', ') : msgs}`).join(' | ');
        setError(fields || 'Error al guardar el reporte');
      } else {
        setError('Error de conexión. ¿El backend está corriendo?');
      }
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSubmitDynamic = async () => {
    if (!reportType || typeof reportType !== 'object') return;
    setIsGenerating(true);
    setError('');
    try {
      await dynamicReportsAPI.create({ template: reportType.id, data: dynamicData });
      navigate('/dashboard');
    } catch (err) {
      if (err.response?.status === 401) { navigate('/login'); return; }
      setError('Error al guardar el reporte dinámico');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleImageUpload = (key, file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => updateDynamicField(key, e.target.result);
    reader.readAsDataURL(file);
  };

  const renderDynamicField = (field, keyPrefix = '') => {
    const dataKey = keyPrefix ? `${keyPrefix}_${field.key}` : field.key;
    const value = dynamicData[dataKey] || '';
    const common = 'w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3.5 py-3 text-sm transition-all placeholder:text-[#9E9B94]';

    if (field.type === 'repeat_group') {
      const count = parseInt(dynamicData[field.repeat_count_field] || 0, 10);
      if (count <= 0) {
        return <p className="text-sm text-[#767269] italic font-sans">Primero ingresá la cantidad en el campo correspondiente.</p>;
      }
      const instances = [];
      for (let i = 0; i < count; i++) {
        const instancePrefix = `${dataKey}_${i}`;
        instances.push(
          <div key={instancePrefix} className="p-4 rounded-lg border border-[#E0DED8] bg-[#F4F3EE] space-y-3">
            <p className="font-mono text-[10px] tracking-wider text-[#1A6B5A]">{field.label} #{i + 1}</p>
            {(field.repeat_fields || []).map(subfield => (
              <div key={`${instancePrefix}_${subfield.key}`} className="space-y-1">
                <label className="font-mono text-[9px] tracking-widest uppercase text-[#767269] block">
                  {subfield.label}
                  {subfield.required && <span className="text-[#C93535] ml-1">*</span>}
                </label>
                {renderDynamicField(subfield, instancePrefix)}
              </div>
            ))}
          </div>
        );
      }
      return <div className="space-y-4">{instances}</div>;
    }

    switch (field.type) {
      case 'textarea':
        return <textarea key={dataKey} className={`${common} resize-none scrollbar-hidden`} rows="3" placeholder={field.placeholder || ''} value={value} onChange={e => updateDynamicField(dataKey, e.target.value)} required={field.required} />;
      case 'select':
        return (
          <select key={dataKey} className={common} value={value} onChange={e => updateDynamicField(dataKey, e.target.value)} required={field.required}>
            <option value="">Seleccionar...</option>
            {(field.options || []).map(opt => <option key={opt} value={opt}>{opt}</option>)}
          </select>
        );
      case 'date':
        return <input key={dataKey} className={common} type="date" value={value} onChange={e => updateDynamicField(dataKey, e.target.value)} required={field.required} />;
      case 'number':
        return <input key={dataKey} className={common} type="number" placeholder={field.placeholder || ''} value={value} onChange={e => updateDynamicField(dataKey, e.target.value)} required={field.required} />;
      case 'email':
        return <input key={dataKey} className={common} type="email" placeholder={field.placeholder || ''} value={value} onChange={e => updateDynamicField(dataKey, e.target.value)} required={field.required} />;
      case 'image':
        return (
          <div className="space-y-2" key={dataKey}>
            <input type="file" accept="image/*" className="w-full text-sm text-[#1C1B18] file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:bg-[#1A6B5A] file:text-white file:text-sm file:font-semibold hover:file:bg-[#2A8A72] cursor-pointer" onChange={e => handleImageUpload(dataKey, e.target.files[0])} required={field.required} />
            {value && (
              <div className="relative inline-block">
                <img src={value} alt={field.label} className="max-h-32 rounded-lg border border-[#E0DED8]" />
                <button type="button" onClick={() => updateDynamicField(dataKey, '')} className="absolute -top-2 -right-2 w-5 h-5 bg-[#C93535] text-white rounded-full text-xs flex items-center justify-center hover:opacity-80">&times;</button>
              </div>
            )}
          </div>
        );
      default:
        return <input key={dataKey} className={common} type="text" placeholder={field.placeholder || ''} value={value} onChange={e => updateDynamicField(dataKey, e.target.value)} required={field.required} />;
    }
  };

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
        <nav className="hidden md:flex items-center gap-8">
          <a className="font-mono text-[11px] tracking-wider text-[#9E9B94] hover:text-[#1A6B5A] transition-colors" href="#" onClick={() => navigate('/dashboard')}>Dashboard</a>
          <a className="font-mono text-[11px] tracking-wider text-[#1A6B5A] border-b-2 border-[#1A6B5A] pb-1" href="#">Reportes</a>
          <a className="font-mono text-[11px] tracking-wider text-[#9E9B94] hover:text-[#1A6B5A] transition-colors" href="#">Analítica</a>
        </nav>
        <div className="flex items-center gap-3 md:gap-4">
          <div className="relative" ref={logoutRef}>
            <button onClick={() => setShowLogout(!showLogout)} className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-[#D6EDE8] flex items-center justify-center text-[#1A6B5A] font-bold cursor-pointer hover:opacity-80 text-sm md:text-base">
              {user ? (user.first_name?.[0] || user.username[0]).toUpperCase() : 'A'}
            </button>
            {showLogout && (
              <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-[#E0DED8] rounded-lg shadow-xl overflow-hidden z-50">
                <div className="px-4 py-3 border-b border-[#E0DED8]">
                  <p className="text-sm text-[#1C1B18] font-semibold">{user ? `${user.first_name} ${user.last_name}`.trim() || user.username : '...'}</p>
                  <p className="text-xs text-[#767269]">{user?.email || ''}</p>
                </div>
                {localStorage.getItem('is_staff') === 'true' && (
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

      <aside className="h-screen w-64 hidden md:flex fixed left-0 top-0 pt-24 pb-8 px-4 flex-col gap-6 bg-[#F4F3EE] border-r border-[#E0DED8] z-40">
        <div className="px-4 mb-2">
          <h2 className="font-sans text-[14px] font-semibold text-[#1A6B5A]">Menú Principal</h2>
          <p className="font-mono text-[10px] tracking-wider text-[#9E9B94] mt-0.5">Resumen y Analítica</p>
        </div>
        <div className="flex flex-col gap-1.5">
          <a className="flex items-center gap-3 text-[#767269] hover:bg-[#EDECEA] hover:text-[#1C1B18] rounded-lg px-4 py-3 transition-all group" href="#" onClick={() => navigate('/dashboard')}>
            <span className="material-symbols-outlined text-[#9E9B94] group-hover:text-[#1A6B5A] text-[20px]">description</span>
            <span className="font-sans text-[12px] font-semibold">Mis Reportes</span>
          </a>
          <a className="flex items-center gap-3 bg-[#D6EDE8] text-[#1A6B5A] rounded-lg px-4 py-3 transition-all" href="#">
            <span className="material-symbols-outlined text-[20px]">add_circle</span>
            <span className="font-sans text-[12px] font-semibold">Generar Nuevo Reporte</span>
          </a>
          {localStorage.getItem('is_staff') === 'true' && <a className="flex items-center gap-3 text-[#767269] hover:bg-[#EDECEA] hover:text-[#1C1B18] rounded-lg px-4 py-3 transition-all group" href="#" onClick={() => navigate('/admin')}>
            <span className="material-symbols-outlined text-[#9E9B94] group-hover:text-[#1A6B5A] text-[20px]">admin_panel_settings</span>
            <span className="font-sans text-[12px] font-semibold">Panel Admin</span>
          </a>}
        </div>
        <div className="mt-auto px-4">
          <button className="w-full py-3 rounded-lg border border-[#D0CEC8] text-[#767269] font-sans text-[12px] font-semibold hover:bg-[#EDECEA] transition-all flex items-center justify-center gap-2">
            <span className="material-symbols-outlined text-[18px]">help</span>
            Soporte
          </button>
        </div>
      </aside>

      <main className="md:ml-64 pt-20 md:pt-32 px-4 md:px-10 pb-8 md:pb-12 min-h-screen flex flex-col items-center">
        <div className="w-full max-w-4xl">
          {currentStep === 0 ? (
            <>
              <div className="mb-6 md:mb-8">
                <h1 className="font-sans text-[28px] md:text-[32px] font-semibold text-[#1C1B18] mb-1">Generar Nuevo Reporte</h1>
                <p className="text-sm text-[#767269]">Elegí el tipo de informe que querés generar.</p>
              </div>

              {templatesLoading ? (
                <div className="text-center py-8"><div className="animate-spin rounded-full border-4 border-[#1A6B5A]/30 border-t-[#1A6B5A] h-8 w-8 inline-block"></div></div>
              ) : templates.length === 0 ? (
                <div className="bg-white border border-[#E0DED8] rounded-lg p-8 md:p-12 text-center">
                  <span className="material-symbols-outlined text-5xl text-[#9E9B94] mb-4">info</span>
                  <p className="text-[#767269] text-sm md:text-[14px]">No hay plantillas activas disponibles en este momento.</p>
                  <p className="text-[#9E9B94] text-xs mt-2">Contactá al administrador para activar una plantilla.</p>
                </div>
              ) : (
                <div className="grid gap-3 md:gap-4">
                  {templates.map(t => (
                    <button key={t.id} onClick={() => handleSelectType(t)} className="bg-white border border-[#E0DED8] rounded-lg p-5 md:p-6 text-left hover:border-[#1A6B5A] transition-all hover:shadow-sm">
                      <div className="flex items-center gap-4">
                        <div className="w-11 h-11 md:w-12 md:h-12 rounded-lg bg-[#D6EDE8] flex items-center justify-center shrink-0">
                          <span className="material-symbols-outlined text-[#2A8A72] text-2xl">view_quilt</span>
                        </div>
                        <div className="min-w-0">
                          <h3 className="font-sans text-[15px] font-semibold text-[#1C1B18] mb-0.5">{t.name}</h3>
                          <p className="font-mono text-[10px] text-[#9E9B94] truncate">{t.description || `${t.fields?.length || 0} campos`}</p>
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              <div className="mb-6 md:mb-8">
                <div className="flex items-center gap-3 mb-1">
                  <button onClick={() => { setReportType(null); setCurrentStep(0); setProgress(0); }} className="material-symbols-outlined text-[#9E9B94] hover:text-[#1A6B5A] transition-colors">arrow_back</button>
                  <h1 className="font-sans text-[22px] md:text-[28px] font-semibold text-[#1C1B18] mb-0">
                    {typeof reportType === 'object' ? reportType.name : 'Informe Tradicional'}
                  </h1>
                </div>
                <p className="text-sm text-[#767269] ml-11">
                  {typeof reportType === 'object' ? `Completá los campos de la plantilla "${reportType.name}"` : 'Completá los datos del informe'}
                </p>
              </div>

              {typeof reportType === 'object' ? (
                <div className="bg-white border border-[#E0DED8] rounded-lg p-5 md:p-8 shadow-sm">
                  <div className="space-y-5">
                    {[...(reportType.fields || [])].sort((a, b) => a.order - b.order).map(field => (
                      <div key={field.key} className="space-y-1.5">
                        <label className="font-mono text-[9px] tracking-widest uppercase text-[#767269] block">
                          {field.label}
                          {field.required && <span className="text-[#C93535] ml-1">*</span>}
                        </label>
                        {renderDynamicField(field)}
                      </div>
                    ))}
                  </div>

                  {error && <div className="mt-4 p-3 rounded-lg bg-[#fce8e8] border border-[#C93535]/30"><p className="text-xs text-[#C93535]">{error}</p></div>}

                  <div className="mt-6 flex justify-end pt-6 border-t border-[#E0DED8]">
                    <button onClick={handleSubmitDynamic} disabled={isGenerating}
                      className="px-6 md:px-8 py-3 rounded-lg bg-[#1A6B5A] text-white font-semibold text-sm hover:bg-[#2A8A72] transition-all flex items-center gap-2 disabled:opacity-50">
                      {isGenerating ? (
                        <><svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> Enviando...</>
                      ) : (
                        <><span className="material-symbols-outlined text-[18px]">send</span> Enviar Reporte</>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="mb-6 md:mb-8">
                    <div className="flex justify-between items-center mb-3 md:mb-4">
                      <span className="font-mono text-[9px] md:text-[10px] tracking-widest uppercase text-[#1A6B5A]">Paso {currentStep} de 3</span>
                      <span className="font-mono text-[9px] md:text-[10px] tracking-wider text-[#9E9B94]">{STEPS[currentStep].name}</span>
                    </div>
                    <div className="h-1.5 w-full bg-[#EDECEA] rounded-full overflow-hidden">
                      <div className="progress-bar-fill h-full bg-[#1A6B5A]" style={{ width: `${progress}%` }}></div>
                    </div>
                  </div>

                  <div className="bg-white border border-[#E0DED8] rounded-lg p-4 md:p-8 shadow-sm relative overflow-hidden">
                    <form className="relative z-10" onSubmit={(e) => e.preventDefault()}>
                      <div className={`form-step ${currentStep === 1 ? 'active' : ''}`}>
                        <div className="space-y-5 md:space-y-6">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
                            <div className="space-y-1.5">
                              <label className="font-mono text-[9px] tracking-widest uppercase text-[#767269] block">Nombre del Proyecto</label>
                              <input className="w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3.5 py-3 text-sm transition-all placeholder:text-[#9E9B94]" placeholder="Ej. Auditoría Q4" type="text" value={formData.nombre_proyecto} onChange={(e) => updateField('nombre_proyecto', e.target.value)} required />
                            </div>
                            <div className="space-y-1.5">
                              <label className="font-mono text-[9px] tracking-widest uppercase text-[#767269] block">Responsable</label>
                              <input className="w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3.5 py-3 text-sm transition-all placeholder:text-[#9E9B94]" placeholder="Nombre del responsable" type="text" value={formData.responsable} onChange={(e) => updateField('responsable', e.target.value)} required />
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <label className="font-mono text-[9px] tracking-widest uppercase text-[#767269] block">Descripción</label>
                            <textarea className="w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3.5 py-3 text-sm transition-all resize-none scrollbar-hidden placeholder:text-[#9E9B94]" placeholder="Describe el objetivo de este reporte..." rows="3" value={formData.descripcion} onChange={(e) => updateField('descripcion', e.target.value)}></textarea>
                          </div>
                          <div className="flex items-center gap-3 p-3 rounded-lg bg-[#F4F3EE] border border-[#E0DED8]">
                            <div className="w-9 h-9 rounded-lg bg-[#D6EDE8] flex items-center justify-center text-[#1A6B5A]">
                              <span className="material-symbols-outlined text-lg">info</span>
                            </div>
                            <div>
                              <p className="text-xs text-[#1C1B18] font-semibold">Campos Obligatorios</p>
                              <p className="font-mono text-[10px] text-[#9E9B94]">Nombre del proyecto y responsable son requeridos.</p>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className={`form-step ${currentStep === 2 ? 'active' : ''}`}>
                        <div className="space-y-5 md:space-y-6">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
                            <div className="space-y-1.5">
                              <label className="font-mono text-[9px] tracking-widest uppercase text-[#767269] block">Fecha de Inicio</label>
                              <input className="w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3.5 py-3 text-sm transition-all" type="date" value={formData.fecha_inicio} onChange={(e) => updateField('fecha_inicio', e.target.value)} required />
                            </div>
                            <div className="space-y-1.5">
                              <label className="font-mono text-[9px] tracking-widest uppercase text-[#767269] block">Fecha de Fin</label>
                              <input className="w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3.5 py-3 text-sm transition-all" type="date" value={formData.fecha_fin} onChange={(e) => updateField('fecha_fin', e.target.value)} required />
                            </div>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
                            <div className="space-y-1.5">
                              <label className="font-mono text-[9px] tracking-widest uppercase text-[#767269] block">Equipo (separado por coma)</label>
                              <input className="w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3.5 py-3 text-sm transition-all placeholder:text-[#9E9B94]" placeholder="Juan, María, Pedro" type="text" value={formData.equipo} onChange={(e) => updateField('equipo', e.target.value)} />
                            </div>
                            <div className="space-y-1.5">
                              <label className="font-mono text-[9px] tracking-widest uppercase text-[#767269] block">Cliente</label>
                              <input className="w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3.5 py-3 text-sm transition-all placeholder:text-[#9E9B94]" placeholder="Nombre del cliente o área" type="text" value={formData.cliente} onChange={(e) => updateField('cliente', e.target.value)} />
                            </div>
                          </div>
                          <div className="space-y-1.5">
                            <label className="font-mono text-[9px] tracking-widest uppercase text-[#767269] block">Avance (%)</label>
                            <input className="w-full h-1.5 bg-[#EDECEA] rounded-lg appearance-none cursor-pointer accent-[#1A6B5A]" type="range" min="0" max="100" step="5" value={formData.porcentaje} onChange={(e) => updateField('porcentaje', parseInt(e.target.value))} />
                            <div className="flex justify-between mt-1">
                              <span className="font-mono text-[10px] text-[#9E9B94]">0%</span>
                              <span className="font-mono text-[10px] text-[#1A6B5A] font-bold">{formData.porcentaje}%</span>
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className={`form-step ${currentStep === 3 ? 'active' : ''}`}>
                        <div className="space-y-5 md:space-y-6">
                          <div className="p-5 md:p-8 rounded-lg bg-[#F4F3EE] border border-[#E0DED8] flex flex-col items-center text-center">
                            <div className="w-14 h-14 md:w-16 md:h-16 rounded-full bg-[#D6EDE8] flex items-center justify-center text-[#1A6B5A] mb-4 md:mb-5">
                              <span className="material-symbols-outlined text-3xl md:text-4xl" style={{ fontVariationSettings: "'FILL' 1" }}>picture_as_pdf</span>
                            </div>
                            <h3 className="font-sans text-[16px] font-semibold text-[#1C1B18] mb-1">Listo para Generar</h3>
                            <p className="text-sm text-[#767269] max-w-md">La configuración está completa. Compilaremos los datos y generaremos el reporte PDF.</p>
                          </div>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:gap-5">
                            <div className="space-y-3">
                              <h4 className="font-mono text-[9px] tracking-widest uppercase text-[#767269]">Preferencias</h4>
                              <div className="space-y-2">
                                <div className="flex items-center gap-2 p-3 rounded-lg bg-white border border-[#E0DED8]">
                                  <span className="font-mono text-[10px] text-[#9E9B94]">Objetivo General</span>
                                  <input className="flex-1 bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-2.5 py-2 text-sm transition-all placeholder:text-[#9E9B94]" placeholder="Objective" type="text" value={formData.objetivo_general} onChange={(e) => updateField('objetivo_general', e.target.value)} />
                                </div>
                              </div>
                            </div>
                            <div className="space-y-3">
                              <h4 className="font-mono text-[9px] tracking-widest uppercase text-[#767269]">Notificaciones</h4>
                              <div className="space-y-1.5">
                                <label className="font-mono text-[9px] tracking-widest uppercase text-[#767269] block">Comentarios Adicionales</label>
                                <textarea className="w-full bg-white border border-[#D0CEC8] text-[#1C1B18] rounded-lg px-3.5 py-3 text-sm transition-all resize-none scrollbar-hidden placeholder:text-[#9E9B94]" placeholder="Comentarios opcionales..." rows="2" value={formData.comentarios} onChange={(e) => updateField('comentarios', e.target.value)}></textarea>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>

                      {error && (
                        <div className="mt-4 p-3 rounded-lg bg-[#fce8e8] border border-[#C93535]/30">
                          <p className="text-xs text-[#C93535]">{error}</p>
                        </div>
                      )}

                      <div className="mt-6 md:mt-10 flex justify-between items-center pt-6 md:pt-8 border-t border-[#E0DED8]">
                        <button type="button" onClick={currentStep === 1 ? () => navigate('/dashboard') : handlePrev}
                          className={`px-5 md:px-7 py-3 rounded-lg border border-[#D0CEC8] text-[#767269] font-semibold text-sm hover:bg-[#F4F3EE] transition-all ${currentStep === 1 ? 'opacity-50' : ''}`}>
                          {currentStep === 1 ? 'Cancelar' : 'Atrás'}
                        </button>
                        <div className="flex gap-3">
                          {currentStep < 3 && (
                            <button type="button" onClick={handleNext}
                              className="px-6 md:px-8 py-3 rounded-lg bg-[#1A6B5A] text-white font-semibold text-sm hover:bg-[#2A8A72] transition-all flex items-center gap-2">
                              Siguiente
                              <span className="material-symbols-outlined md:inline hidden text-[18px]">arrow_forward</span>
                            </button>
                          )}
                          {currentStep === 3 && (
                            <button type="button" onClick={handleSubmitTraditional} disabled={isGenerating}
                              className="px-6 md:px-10 py-3 rounded-lg bg-[#1A6B5A] text-white font-semibold text-sm hover:bg-[#2A8A72] transition-all flex items-center gap-2 disabled:opacity-50">
                              {isGenerating ? (
                                <><svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg> Generando...</>
                              ) : (
                                <><span className="material-symbols-outlined text-[18px]">picture_as_pdf</span> Generar PDF</>
                              )}
                            </button>
                          )}
                        </div>
                      </div>
                    </form>
                  </div>
                </>
              )}
            </>
          )}
        </div>
      </main>
    </div>
  );
};

export default ReportForm;
