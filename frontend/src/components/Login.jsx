import { useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { authAPI } from '../api';

const Login = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regPassword2, setRegPassword2] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const containerRef = useRef(null);
  const navigate = useNavigate();

  const toggleAuth = useCallback(() => {
    const container = containerRef.current;
    if (container) {
      container.classList.add('opacity-0', 'scale-95');
      setTimeout(() => {
        setIsLogin(!isLogin);
        setError('');
        container.classList.remove('opacity-0', 'scale-95');
        container.classList.add('opacity-100', 'scale-100');
      }, 300);
    }
  }, [isLogin]);

  useEffect(() => {
    const handleMouseMove = (e) => {
      const blobs = document.querySelectorAll('.parallax-blob');
      const x = (e.clientX / window.innerWidth - 0.5) * 40;
      const y = (e.clientY / window.innerHeight - 0.5) * 40;
      blobs.forEach((blob, i) => {
        const factor = (i + 1) * 0.5;
        blob.style.transform = `translate(${x * factor}px, ${y * factor}px)`;
      });
    };
    document.addEventListener('mousemove', handleMouseMove);
    return () => document.removeEventListener('mousemove', handleMouseMove);
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await authAPI.login(username, password);
      localStorage.setItem('access_token', res.data.access);
      localStorage.setItem('refresh_token', res.data.refresh);
      localStorage.setItem('is_staff', res.data.user?.is_staff ? 'true' : 'false');
      navigate('/dashboard');
    } catch (err) {
      const data = err.response?.data;
      if (data) {
        const detail = data.detail || (data.non_field_errors && data.non_field_errors.join('. '));
        setError(detail || 'Invalid credentials');
      } else {
        setError('Connection error. Is the backend running?');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    if (regPassword !== regPassword2) {
      setError('Passwords do not match');
      setLoading(false);
      return;
    }

    try {
      if (!regUsername.trim()) {
        setError('Username is required');
        setLoading(false);
        return;
      }
      await authAPI.register({
        username: regUsername.trim(),
        email: regEmail,
        password: regPassword,
        password2: regPassword2,
        first_name: firstName,
        last_name: lastName,
      });
      const res = await authAPI.login(regUsername, regPassword);
      localStorage.setItem('access_token', res.data.access);
      localStorage.setItem('refresh_token', res.data.refresh);
      localStorage.setItem('is_staff', res.data.user?.is_staff ? 'true' : 'false');
      navigate('/dashboard');
    } catch (err) {
      const data = err.response?.data;
      if (data) {
        const msgs = Object.values(data).flat().join('. ');
        setError(msgs || 'Registration failed');
      } else {
        setError('Connection error. Is the backend running?');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-6 relative overflow-hidden bg-[#FAFAF8]">
      <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-[#1A6B5A]/3 rounded-full blur-[120px] pointer-events-none parallax-blob"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[30%] h-[30%] bg-[#2A8A72]/3 rounded-full blur-[100px] pointer-events-none parallax-blob"></div>

      <div ref={containerRef} className="w-full max-w-[440px] z-10 transition-all duration-500 ease-in-out opacity-100 scale-100">
        <div className="flex flex-col items-center mb-6 md:mb-10">
          <svg width="44" height="44" viewBox="0 0 52 52" fill="none" className="mb-3 md:mb-4">
            <rect x="1.5" y="1.5" width="49" height="49" rx="10" stroke="#1A6B5A" strokeWidth="1.5"/>
            <rect x="1.5" y="1.5" width="49" height="49" rx="10" fill="#EEF7F5"/>
            <line x1="14" y1="18" x2="38" y2="18" stroke="#1A6B5A" strokeWidth="2" strokeLinecap="round"/>
            <line x1="14" y1="26" x2="32" y2="26" stroke="#1A6B5A" strokeWidth="2" strokeLinecap="round"/>
            <line x1="14" y1="34" x2="24" y2="34" stroke="#1A6B5A" strokeWidth="2" strokeLinecap="round"/>
            <circle cx="38" cy="34" r="6" fill="#1A6B5A"/>
            <line x1="38" y1="31" x2="38" y2="37" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
            <line x1="35" y1="34" x2="41" y2="34" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
          <h1 className="font-sans text-[22px] font-semibold tracking-tight text-[#1C1B18]">Fieldnote<span className="text-[#1A6B5A]">.</span></h1>
          <p className="text-sm text-[#767269] mt-1">Gestión de Reportes Profesionales</p>
        </div>

        {isLogin ? (
          <div className="bg-white border border-[#E0DED8] rounded-lg p-6 md:p-10 shadow-lg">
            <div className="mb-6 md:mb-8">
              <h2 className="font-sans text-[18px] font-semibold text-[#1C1B18]">Bienvenido</h2>
              <p className="text-sm text-[#767269]">Ingresa tus credenciales para acceder al panel.</p>
            </div>
            <form className="space-y-4 md:space-y-5" onSubmit={handleLogin}>
              <div className="space-y-1.5 md:space-y-2">
                <label className="text-[11px] font-semibold uppercase tracking-widest text-[#767269]" htmlFor="username">USUARIO O CORREO</label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9E9B94] text-lg">person</span>
                  <input className="w-full bg-white border border-[#D0CEC8] rounded-lg py-3 pl-10 pr-3.5 text-sm text-[#1C1B18] placeholder:text-[#9E9B94] focus:border-[#1A6B5A] focus:shadow-[0_0_0_3px_rgba(26,107,90,0.1)] transition-all" id="username" placeholder="usuario o correo" type="text" value={username} onChange={(e) => setUsername(e.target.value)} required />
                </div>
              </div>
              <div className="space-y-1.5 md:space-y-2">
                <label className="text-[11px] font-semibold uppercase tracking-widest text-[#767269]" htmlFor="password">CONTRASEÑA</label>
                <div className="relative">
                  <span className="material-symbols-outlined absolute left-3.5 top-1/2 -translate-y-1/2 text-[#9E9B94] text-lg">lock</span>
                  <input className="w-full bg-white border border-[#D0CEC8] rounded-lg py-3 pl-10 pr-3.5 text-sm text-[#1C1B18] placeholder:text-[#9E9B94] focus:border-[#1A6B5A] focus:shadow-[0_0_0_3px_rgba(26,107,90,0.1)] transition-all" id="password" placeholder="••••••••" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                </div>
              </div>
              {error && <p className="text-sm text-[#C93535] text-center">{error}</p>}
              <button className="w-full bg-[#1A6B5A] text-white font-semibold text-sm py-3 rounded-lg hover:bg-[#2A8A72] active:scale-[0.98] transition-all" type="submit" disabled={loading}>
                {loading ? 'Iniciando sesión...' : 'Iniciar Sesión'}
              </button>
            </form>
            <div className="mt-8 md:mt-10 flex flex-col items-center space-y-4">
              <div className="flex items-center w-full gap-4">
                <div className="h-[1px] bg-[#E0DED8] flex-grow"></div>
                <span className="text-[11px] font-mono tracking-wider text-[#9E9B94]">O CONTINUA CON</span>
                <div className="h-[1px] bg-[#E0DED8] flex-grow"></div>
              </div>
              <div className="flex gap-3 md:gap-4 w-full">
                <button className="flex-1 bg-white border border-[#D0CEC8] rounded-lg py-3 flex items-center justify-center hover:bg-[#F4F3EE] transition-colors text-sm font-medium text-[#2E2D29]">
                  <svg className="w-5 h-5 mr-2" viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
                  <span>Google</span>
                </button>
                <button className="flex-1 bg-white border border-[#D0CEC8] rounded-lg py-3 flex items-center justify-center hover:bg-[#F4F3EE] transition-colors text-sm font-medium text-[#2E2D29]">
                  <span className="material-symbols-outlined text-lg mr-2">terminal</span>
                  <span>SSO</span>
                </button>
              </div>
              <p className="text-sm text-[#767269] mt-4 md:mt-6">
                ¿No tienes cuenta?
                <button className="text-[#1A6B5A] font-semibold hover:underline cursor-pointer ml-1" onClick={toggleAuth} type="button">Registrarse</button>
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-white border border-[#E0DED8] rounded-lg p-6 md:p-10 shadow-lg">
            <div className="mb-6 md:mb-8">
              <h2 className="font-sans text-[18px] font-semibold text-[#1C1B18]">Crear Cuenta</h2>
              <p className="text-sm text-[#767269]">Únete a Fieldnote hoy.</p>
            </div>
            <form className="space-y-4" onSubmit={handleRegister}>
              <div className="grid grid-cols-2 gap-3 md:gap-4">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-widest text-[#767269]">NOMBRE</label>
                  <input className="w-full bg-white border border-[#D0CEC8] rounded-lg py-3 px-3.5 text-sm text-[#1C1B18] placeholder:text-[#9E9B94] focus:border-[#1A6B5A] focus:shadow-[0_0_0_3px_rgba(26,107,90,0.1)] transition-all" placeholder="Juan" type="text" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                </div>
                <div className="space-y-1.5">
                  <label className="text-[11px] font-semibold uppercase tracking-widest text-[#767269]">APELLIDO</label>
                  <input className="w-full bg-white border border-[#D0CEC8] rounded-lg py-3 px-3.5 text-sm text-[#1C1B18] placeholder:text-[#9E9B94] focus:border-[#1A6B5A] focus:shadow-[0_0_0_3px_rgba(26,107,90,0.1)] transition-all" placeholder="Pérez" type="text" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-widest text-[#767269]">USUARIO</label>
                <input className="w-full bg-white border border-[#D0CEC8] rounded-lg py-3 px-3.5 text-sm text-[#1C1B18] placeholder:text-[#9E9B94] focus:border-[#1A6B5A] focus:shadow-[0_0_0_3px_rgba(26,107,90,0.1)] transition-all" placeholder="Elige un usuario" type="text" value={regUsername} onChange={(e) => setRegUsername(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-widest text-[#767269]">CORREO</label>
                <input className="w-full bg-white border border-[#D0CEC8] rounded-lg py-3 px-3.5 text-sm text-[#1C1B18] placeholder:text-[#9E9B94] focus:border-[#1A6B5A] focus:shadow-[0_0_0_3px_rgba(26,107,90,0.1)] transition-all" placeholder="correo@ejemplo.com" type="email" value={regEmail} onChange={(e) => setRegEmail(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-widest text-[#767269]">CONTRASEÑA</label>
                <input className="w-full bg-white border border-[#D0CEC8] rounded-lg py-3 px-3.5 text-sm text-[#1C1B18] placeholder:text-[#9E9B94] focus:border-[#1A6B5A] focus:shadow-[0_0_0_3px_rgba(26,107,90,0.1)] transition-all" placeholder="Crea una contraseña segura" type="password" value={regPassword} onChange={(e) => setRegPassword(e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold uppercase tracking-widest text-[#767269]">CONFIRMAR CONTRASEÑA</label>
                <input className="w-full bg-white border border-[#D0CEC8] rounded-lg py-3 px-3.5 text-sm text-[#1C1B18] placeholder:text-[#9E9B94] focus:border-[#1A6B5A] focus:shadow-[0_0_0_3px_rgba(26,107,90,0.1)] transition-all" placeholder="Repite la contraseña" type="password" value={regPassword2} onChange={(e) => setRegPassword2(e.target.value)} required />
              </div>
              <div className="flex items-start gap-3">
                <input className="mt-1 rounded border-[#D0CEC8] text-[#1A6B5A] focus:ring-[#1A6B5A]" id="terms" type="checkbox" required />
                <label className="text-sm text-[#767269]" htmlFor="terms">
                  Acepto los <a className="text-[#1A6B5A] hover:underline" href="#">Términos de Servicio</a> y la <a className="text-[#1A6B5A] hover:underline" href="#">Política de Privacidad</a>.
                </label>
              </div>
              {error && <p className="text-sm text-[#C93535] text-center">{error}</p>}
              <button className="w-full bg-[#1A6B5A] text-white font-semibold text-sm py-3 rounded-lg hover:bg-[#2A8A72] active:scale-[0.98] transition-all" type="submit" disabled={loading}>
                {loading ? 'Creando cuenta...' : 'Crear Cuenta'}
              </button>
            </form>
            <div className="mt-6 md:mt-8 flex flex-col items-center">
              <p className="text-sm text-[#767269]">
                ¿Ya tienes cuenta?
                <button className="text-[#1A6B5A] font-semibold hover:underline cursor-pointer ml-1" onClick={toggleAuth} type="button">Iniciar Sesión</button>
              </p>
            </div>
          </div>
        )}

        <div className="mt-6 md:mt-12 flex justify-center gap-4 md:gap-8 opacity-40 hover:opacity-100 transition-opacity flex-wrap">
          <a className="text-[11px] font-mono tracking-wider text-[#9E9B94] hover:text-[#1A6B5A] transition-colors" href="#">Estado del Sistema</a>
          <a className="text-[11px] font-mono tracking-wider text-[#9E9B94] hover:text-[#1A6B5A] transition-colors" href="#">Soporte</a>
          <a className="text-[11px] font-mono tracking-wider text-[#9E9B94] hover:text-[#1A6B5A] transition-colors" href="#">API Docs</a>
        </div>
      </div>

      <div className="hidden lg:block absolute top-1/2 right-[5%] -translate-y-1/2 w-[35%] h-[70%] z-0">
        <div className="relative w-full h-full rounded-[10px] overflow-hidden shadow-lg border border-[#E0DED8]">
          <div className="w-full h-full bg-[#F4F3EE] flex items-center justify-center">
            <div className="text-center p-10">
              <svg width="80" height="80" viewBox="0 0 52 52" fill="none" className="opacity-30">
                <rect x="1.5" y="1.5" width="49" height="49" rx="10" stroke="#1A6B5A" strokeWidth="1.5"/>
                <line x1="14" y1="18" x2="38" y2="18" stroke="#1A6B5A" strokeWidth="2.5" strokeLinecap="round"/>
                <line x1="14" y1="26" x2="32" y2="26" stroke="#1A6B5A" strokeWidth="2.5" strokeLinecap="round"/>
                <line x1="14" y1="34" x2="24" y2="34" stroke="#1A6B5A" strokeWidth="2.5" strokeLinecap="round"/>
                <circle cx="38" cy="34" r="6" fill="#1A6B5A"/>
                <line x1="38" y1="31" x2="38" y2="37" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
                <line x1="35" y1="34" x2="41" y2="34" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
              </svg>
            </div>
          </div>
          <div className="absolute bottom-10 left-10 right-10">
            <div className="bg-white/90 border border-[#E0DED8] p-6 rounded-lg shadow-md">
              <p className="font-sans text-[14px] text-[#2E2D29] leading-relaxed italic">
                "Fieldnote ha transformado la forma en que documentamos nuestro trabajo en terreno."
              </p>
              <div className="mt-4 flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-[#D6EDE8] flex items-center justify-center font-bold text-[#1A6B5A]">EA</div>
                <div>
                  <p className="font-sans text-[13px] font-semibold text-[#1C1B18]">Elena Vance</p>
                  <p className="font-mono text-[10px] tracking-widest uppercase text-[#1A6B5A]">Directora de Analítica</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Login;
