
import React, { useState, useEffect, createContext, useContext } from 'react';
import { HashRouter, Routes, Route, Navigate, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard, FileText, ClipboardList, Building2,
  Bell, Settings, LogOut, User as UserIcon, Mail, Search,
  Filter, Plus, MoreVertical, ExternalLink, Trash2, Edit2, ChevronRight, CheckCircle, Clock, ShieldCheck, Loader2, BarChart3, Lock, UserPlus, Users as UsersIcon, Megaphone, Sparkles
} from 'lucide-react';
import { User, UserRole, Municipality } from './types';
import { MOCK_USERS, MOCK_MUNICIPALITIES } from './mockData';
import { DataProvider } from './DataContext';

// Logo oficial ASSP reconstruída conforme a identidade visual solicitada
const ASSP_LOGO = "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjEwMCIgdmlld0JveD0iMCAwIDIwMCAxMDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPHRleHQgeD0iNTAlIiB5PSI0MCUiIGRvbWluYW50LWJhc2VsaW5lPSJtaWRkbGUiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZvbnQtZmFtaWx5PSJTZXJpZiwgR2VvcmdpYSwgUGFsYXRpbm8iIGZvbnQtd2VpZ2h0PSI5MDAiIGZvbnQtc2l6ZT0iNjAiIGZpbGw9IiMxZTI5M2IiPkFTU1A8L3RleHQ+CiAgPGxpbmUgeDE9IjIwIiB5MT0iNjUiIHgyPSIxODAiIHkyPSI2NSIgc3Ryb2tlPSIjMWU0MGFmIiBzdHJva2Utd2lkdGg9IjQiLz4KICA8dGV4dCB4PSI1MCUiIHk9Ijg1JSIgZG9taW5hbnQtYmFzZWxpbmU9Im1pZGRsZSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZm9udC1mYW1pbHk9IidJbnRlcicsIHNhbnMtc2VyaWYiIGZvbnQtd2VpZ2h0PSJib2xkIiBmb250LXNpemU9IjgiIGZpbGw9IiMxZTI5M2IiIGxldHRlci1zcGFjaW5nPSIxIj5BU1NFU1NPUklBIEUgUExBTkVKQU1FTlRPPC90ZXh0Pgo8L3N2Zz4=";

// --- Auth Context ---
interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (email: string, password?: string) => Promise<void>;
  register: (data: Partial<User>) => Promise<void>;
  logout: () => void;
}
const AuthContext = createContext<AuthContextType | null>(null);

const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const savedUser = localStorage.getItem('assessoria_user');
    if (savedUser) {
      setUser(JSON.parse(savedUser));
    }
    setLoading(false);
  }, []);

  const login = async (email: string, password?: string) => {
    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 800));

    if (email === 'assppb@gmail.com' && password === 'admin123') {
      const admin = { id: 'u1', nome: 'Administrador Master', email, role: UserRole.ASSESSORIA_ADMIN, municipalityId: null, status: 'ATIVO', createdAt: new Date().toISOString() } as User;
      setUser(admin);
      localStorage.setItem('assessoria_user', JSON.stringify(admin));
      setLoading(false);
      return;
    }

    const localUsers = JSON.parse(localStorage.getItem('registered_users') || '[]');
    const foundUser = [...MOCK_USERS, ...localUsers].find(u => u.email.toLowerCase() === email.toLowerCase());

    if (foundUser) {
      setUser(foundUser);
      localStorage.setItem('assessoria_user', JSON.stringify(foundUser));
    } else {
      alert('Credenciais inválidas! Verifique e-mail e senha.');
    }
    setLoading(false);
  };

  const register = async (data: Partial<User>) => {
    setLoading(true);
    await new Promise(resolve => setTimeout(resolve, 800));
    const newUser = {
      ...data,
      id: Math.random().toString(36).substr(2, 9),
      status: 'ATIVO',
      createdAt: new Date().toISOString()
    } as User;

    const localUsers = JSON.parse(localStorage.getItem('registered_users') || '[]');
    localStorage.setItem('registered_users', JSON.stringify([...localUsers, newUser]));
    setUser(newUser);
    localStorage.setItem('assessoria_user', JSON.stringify(newUser));
    setLoading(false);
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('assessoria_user');
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext)!;

// --- Pages & Components ---
import Dashboard from './pages/Dashboard';
import Proposals from './pages/Proposals';
import Agreements from './pages/Agreements';
import MunicipalitiesPage from './pages/Municipalities';
import AlertsPage from './pages/AlertsPage';
import TechnicalSheet from './pages/TechnicalSheet';
import PapMacPage from './pages/PapMacPage';
import ReportsPage from './pages/ReportsPage';
import UsersPage from './pages/UsersPage';
import AnnouncementsPage from './pages/AnnouncementsPage';
import SettingsPage from './pages/SettingsPage';
import OficioGeneratorPage from './pages/OficioGeneratorPage';

const SidebarLink: React.FC<{ to: string, icon: React.ReactNode, label: string }> = ({ to, icon, label }) => {
  const location = useLocation();
  const isActive = location.pathname === to;
  return (
    <Link
      to={to}
      className={`group flex items-center space-x-3 px-4 py-3 rounded-xl transition-all duration-300 relative overflow-hidden ${isActive ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-900/40 translate-x-1' : 'text-slate-400 hover:bg-slate-800/50 hover:text-indigo-400 hover:translate-x-1'
        }`}
    >
      {isActive && (
        <span className="absolute left-0 top-1/4 bottom-1/4 w-1 bg-white rounded-r-full" />
      )}
      <div className={`transition-transform duration-300 ${isActive ? 'scale-110' : 'group-hover:scale-110 text-slate-500 group-hover:text-indigo-400'}`}>
        {icon}
      </div>
      <span className={`text-sm font-bold transition-all duration-300 ${isActive ? 'tracking-tight' : 'group-hover:text-white'}`}>
        {label}
      </span>
      {isActive && (
        <div className="absolute right-3 opacity-50">
          <ChevronRight size={14} />
        </div>
      )}
    </Link>
  );
};

const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading, logout } = useAuth();

  if (loading) return (
    <div className="h-screen flex items-center justify-center bg-slate-50">
      <Loader2 className="animate-spin text-indigo-600" size={40} />
    </div>
  );

  if (!user) return <Navigate to="/login" />;

  // Global users are Admins or Global Collaborators
  const isGlobal = user.role === UserRole.ASSESSORIA_ADMIN || user.role === UserRole.COLABORADOR_ASSP;
  const municipality = isGlobal ? 'Assessoria Geral' : MOCK_MUNICIPALITIES.find(m => m.id === user.municipalityId)?.nome;

  return (
    <div className="flex h-screen overflow-hidden bg-slate-50">
      <aside className="w-64 bg-slate-900 text-white flex flex-col no-print shrink-0">
        <div className="p-6 border-b border-slate-800 text-center">
          <div className="bg-white p-2 rounded-2xl mb-4 inline-block shadow-lg">
            <img src={ASSP_LOGO} alt="ASSP Logo" className="h-14 w-auto object-contain" />
          </div>
          <div>
            <h1 className="text-sm font-black uppercase tracking-tighter leading-tight text-white">ASSP</h1>
            <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">Gestão Inteligente</p>
          </div>

          {isGlobal && (
            <div className="flex items-center justify-center space-x-1 mt-4 px-2 py-1 bg-indigo-500/20 text-indigo-400 rounded-md border border-indigo-500/30">
              <ShieldCheck size={12} />
              <span className="text-[10px] font-black uppercase tracking-wider">{user.role === UserRole.ASSESSORIA_ADMIN ? 'Acesso Master' : 'Colaborador Global'}</span>
            </div>
          )}
        </div>

        <nav className="flex-1 p-4 space-y-2 overflow-y-auto">
          <SidebarLink to="/" icon={<LayoutDashboard size={20} />} label="Dashboard" />
          <SidebarLink to="/proposals" icon={<ClipboardList size={20} />} label="Propostas" />
          <SidebarLink to="/agreements" icon={<FileText size={20} />} label="Convênios" />
          <SidebarLink to="/announcements" icon={<Megaphone size={20} />} label="Comunicados" />
          <SidebarLink to="/pap-mac" icon={<Search size={20} />} label="PAP / MAC" />
          <SidebarLink to="/oficios" icon={<Sparkles size={20} />} label="Gerador de Ofício" />
          <SidebarLink to="/alerts" icon={<Bell size={20} />} label="Alertas" />
          <SidebarLink to="/reports" icon={<BarChart3 size={20} />} label="Relatórios" />
          {isGlobal && (
            <>
              <div className="pt-4 pb-2 px-4 text-xs font-semibold text-slate-500 uppercase">Gestão Global</div>
              <SidebarLink to="/municipalities" icon={<Building2 size={20} />} label="Prefeituras" />
              <SidebarLink to="/users" icon={<UsersIcon size={20} />} label="Usuários" />
              <SidebarLink to="/settings" icon={<Settings size={20} />} label="Configurações" />
            </>
          )}
        </nav>

        <div className="p-4 border-t border-slate-800 bg-slate-950/30">
          <div className="flex items-center space-x-3 mb-4">
            <div className="bg-indigo-600 w-10 h-10 rounded-full flex items-center justify-center border border-indigo-400 overflow-hidden">
              <UserIcon size={20} className="text-white" />
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-semibold truncate">{user.nome}</p>
              <p className="text-[10px] text-indigo-400 font-bold uppercase truncate">{municipality}</p>
            </div>
          </div>
          <button
            onClick={logout}
            className="w-full flex items-center justify-center space-x-2 py-2 text-red-400 hover:bg-red-900/20 rounded-lg transition-colors border border-transparent hover:border-red-900/50"
          >
            <LogOut size={18} />
            <span className="text-sm font-medium">Sair do Sistema</span>
          </button>
        </div>
      </aside>

      <main className="flex-1 flex flex-col overflow-hidden relative">
        <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 no-print shrink-0">
          <div className="flex items-center space-x-4">
            <h2 className="text-xl font-semibold text-slate-800">
              Portal {municipality}
            </h2>
          </div>
          <div className="flex items-center space-x-6">
            <div className="flex flex-col items-end">
              <span className="text-[10px] font-black uppercase text-indigo-600 tracking-widest">{user.role}</span>
              <span className="text-[11px] text-slate-400">Sessão Ativa</span>
            </div>
          </div>
        </header>
        <div className="flex-1 overflow-y-auto p-8 relative scroll-smooth">
          {children}
        </div>
      </main>
    </div>
  );
};

const LoginPage = () => {
  const { user, login, register, loading } = useAuth();
  const [isRegistering, setIsRegistering] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nome, setNome] = useState('');
  const [municipalityId, setMunicipalityId] = useState('m1');
  const [role, setRole] = useState<UserRole>(UserRole.TECNICO_PREFEITURA);

  if (user) return <Navigate to="/" replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isRegistering) {
      await register({ email, nome, municipalityId, role, password });
    } else {
      await login(email, password);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl overflow-hidden border border-slate-200">
        <div className="p-10 bg-white text-center relative overflow-hidden border-b border-slate-100">
          <div className="relative z-10">
            <div className="mb-6">
              <img
                src={ASSP_LOGO}
                alt="ASSP Assessoria e Planejamento"
                className="h-32 mx-auto object-contain"
              />
            </div>
            <h1 className="text-2xl font-black tracking-tight uppercase text-slate-900">ASSP</h1>
            <p className="text-slate-500 font-bold uppercase text-[10px] tracking-[0.2em] mt-2">
              Plataforma de Gestão Pública
            </p>
          </div>
        </div>
        <div className="p-10">
          <form onSubmit={handleSubmit} className="space-y-4">
            {isRegistering && (
              <div>
                <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Nome Completo</label>
                <input required type="text" value={nome} onChange={e => setNome(e.target.value)} className="w-full px-5 py-3 rounded-xl border bg-slate-50 focus:ring-2 focus:ring-indigo-500" />
              </div>
            )}
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">E-mail de Acesso</label>
              <input required type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full px-5 py-3 rounded-xl border bg-slate-50 focus:ring-2 focus:ring-indigo-500" placeholder="exemplo@email.com" />
            </div>
            <div>
              <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">{isRegistering ? 'Criar Senha' : 'Senha'}</label>
              <input required type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full px-5 py-3 rounded-xl border bg-slate-50 focus:ring-2 focus:ring-indigo-500" placeholder="••••••••" />
            </div>
            {isRegistering && (
              <>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Prefeitura</label>
                  <select value={municipalityId} onChange={e => setMunicipalityId(e.target.value)} className="w-full px-5 py-3 rounded-xl border bg-slate-50">
                    {MOCK_MUNICIPALITIES.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-400 uppercase mb-1">Perfil de Acesso</label>
                  <select value={role} onChange={e => setRole(e.target.value as UserRole)} className="w-full px-5 py-3 rounded-xl border bg-slate-50">
                    <option value={UserRole.PREFEITO}>Prefeito</option>
                    <option value={UserRole.SECRETARIO}>Secretário</option>
                    <option value={UserRole.TECNICO_PREFEITURA}>Técnico da Prefeitura</option>
                    <option value={UserRole.COLABORADOR_ASSP}>Colaborador Global ASSP</option>
                  </select>
                </div>
              </>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-slate-900 text-white py-4 rounded-xl font-black uppercase tracking-widest hover:bg-slate-800 flex items-center justify-center space-x-2 shadow-xl shadow-slate-200 transition-all"
            >
              {loading ? <Loader2 className="animate-spin" /> : <span>{isRegistering ? 'Criar Conta' : 'Entrar no Sistema'}</span>}
            </button>

            <div className="text-center pt-4">
              <button
                type="button"
                onClick={() => setIsRegistering(!isRegistering)}
                className="text-xs font-bold text-indigo-600 hover:underline"
              >
                {isRegistering ? 'Já tenho conta? Entrar agora' : 'É usuário de prefeitura? Cadastre-se aqui'}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <DataProvider>
        <HashRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/" element={<Layout><Dashboard /></Layout>} />
            <Route path="/proposals" element={<Layout><Proposals /></Layout>} />
            <Route path="/proposals/:id" element={<Layout><TechnicalSheet type="PROPOSAL" /></Layout>} />
            <Route path="/agreements" element={<Layout><Agreements /></Layout>} />
            <Route path="/agreements/:id" element={<Layout><TechnicalSheet type="AGREEMENT" /></Layout>} />
            <Route path="/pap-mac" element={<Layout><PapMacPage /></Layout>} />
            <Route path="/announcements" element={<Layout><AnnouncementsPage /></Layout>} />
            <Route path="/municipalities" element={<Layout><MunicipalitiesPage /></Layout>} />
            <Route path="/users" element={<Layout><UsersPage /></Layout>} />
            <Route path="/alerts" element={<Layout><AlertsPage /></Layout>} />
            <Route path="/reports" element={<Layout><ReportsPage /></Layout>} />
            <Route path="/oficios" element={<Layout><OficioGeneratorPage /></Layout>} />
            <Route path="/settings" element={<Layout><SettingsPage /></Layout>} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </HashRouter>
      </DataProvider>
    </AuthProvider>
  );
}
