
import React from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Cell, PieChart, Pie, AreaChart, Area
} from 'recharts';
import {
  TrendingUp, DollarSign, FileText,
  ClipboardList, AlertTriangle, Clock,
  Megaphone, ArrowUpRight, CheckCircle2,
  Activity, ShieldCheck, ExternalLink, Calendar,
  BarChart3, Bell, ChevronRight
} from 'lucide-react';
import { useData } from '../DataContext';
import { useAuth } from '../App';
import { UserRole, AlertStatus } from '../types';
import { useNavigate } from 'react-router-dom';

const StatCard: React.FC<{
  title: string,
  value: string | number,
  trend?: string,
  icon: React.ReactNode,
  color: string,
  sub: string
}> = ({ title, value, trend, icon, color, sub }) => (
  <div className="bg-white p-7 rounded-[2.5rem] shadow-xl shadow-slate-200/50 border border-slate-50 hover:shadow-2xl hover:-translate-y-1 transition-all duration-500 group">
    <div className="flex items-center justify-between mb-6">
      <div className={`p-4 rounded-2xl ${color} group-hover:scale-110 transition-transform shadow-inner`}>
        {icon}
      </div>
      {trend && (
        <div className="flex items-center space-x-1 text-[10px] font-black uppercase text-emerald-600 bg-emerald-50 px-2 py-1 rounded-full">
          <ArrowUpRight size={12} />
          <span>{trend}</span>
        </div>
      )}
    </div>
    <div>
      <p className="text-slate-400 text-[10px] font-black uppercase tracking-widest">{title}</p>
      <h3 className="text-2xl font-black text-slate-900 mt-1">{value}</h3>
      <p className="text-slate-500 text-xs font-medium mt-1">{sub}</p>
    </div>
  </div>
);

const Dashboard: React.FC = () => {
  const { proposals, agreements, alerts, announcements, papMacLimits, processAlertsRoutine, municipalities } = useData();
  const { user } = useAuth();
  const navigate = useNavigate();

  const isGlobal = user?.role === UserRole.ASSESSORIA_ADMIN || user?.role === UserRole.COLABORADOR_ASSP;
  const currentMunicipality = municipalities.find(m => m.id === user?.municipalityId);

  // Filtragem Tenant
  const filteredProposals = proposals.filter(p => isGlobal || p.municipalityId === user?.municipalityId);
  const filteredAgreements = agreements.filter(a => isGlobal || a.municipalityId === user?.municipalityId);
  const filteredAlerts = alerts.filter(a => (isGlobal || a.municipalityId === user?.municipalityId) && a.status === AlertStatus.ATIVO);
  const filteredLimits = papMacLimits.filter(l => isGlobal || l.municipalityId === user?.municipalityId);

  const totalValue = filteredAgreements.reduce((acc, curr) => acc + curr.valorTotal, 0) +
    filteredProposals.reduce((acc, curr) => acc + curr.valorTotal, 0);

  const signedRate = filteredAgreements.length > 0
    ? ((filteredAgreements.length / (filteredProposals.length + filteredAgreements.length)) * 100).toFixed(0)
    : 0;

  const chartData = [
    { name: 'Jan', captação: 450, execução: 300 },
    { name: 'Fev', captação: 520, execução: 380 },
    { name: 'Mar', captação: 610, execução: 420 },
    { name: 'Abr', captação: 480, execução: 450 },
    { name: 'Mai', captação: 550, execução: 490 },
    { name: 'Jun', captação: 700, execução: 520 },
  ];

  return (
    <div className="space-y-8 pb-10">
      {/* Header Estratégico */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 bg-slate-900 p-8 rounded-[2.5rem] text-white shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/10 rounded-full -mr-20 -mt-20 blur-3xl"></div>
        <div className="relative z-10">
          <div className="flex items-center space-x-3 text-indigo-400 mb-2">
            <Activity size={18} />
            <span className="text-[10px] font-black uppercase tracking-[0.3em]">Status de Operação</span>
          </div>
          <h1 className="text-3xl font-black tracking-tighter">
            Olá, {user?.nome.split(' ')[0]}! 👋
          </h1>
          <p className="text-slate-400 font-medium mt-1">
            {isGlobal ? 'Visão global da assessoria ASSP.' : `Monitoramento em tempo real: Prefeitura de ${currentMunicipality?.nome}.`}
          </p>
        </div>
        <div className="flex space-x-4 relative z-10">
          <button
            onClick={processAlertsRoutine}
            className="bg-white/10 backdrop-blur-md border border-white/20 text-white px-6 py-3 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-white/20 transition-all flex items-center space-x-2"
          >
            <Clock size={16} />
            <span>Verificar Prazos</span>
          </button>
          <button
            onClick={() => navigate('/reports')}
            className="bg-indigo-600 text-white px-6 py-3 rounded-2xl font-black uppercase text-[10px] tracking-widest hover:bg-indigo-700 transition-all flex items-center space-x-2 shadow-lg shadow-indigo-500/20"
          >
            <BarChart3 size={16} />
            <span>Relatórios</span>
          </button>
        </div>
      </div>

      {/* Grid de KPIs Financeiros */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-8">
        <StatCard
          title="Recursos Captados"
          value={`R$ ${(totalValue / 1000000).toFixed(1)}M`}
          sub="Convênios + Propostas"
          trend="+14%"
          icon={<DollarSign size={24} className="text-indigo-600" />}
          color="bg-indigo-50"
        />
        <StatCard
          title="Taxa de Conversão"
          value={`${signedRate}%`}
          sub="Propostas Assinadas"
          trend="+5%"
          icon={<CheckCircle2 size={24} className="text-emerald-600" />}
          color="bg-emerald-50"
        />
        <StatCard
          title="Atenção Crítica"
          value={filteredAlerts.length}
          sub="Pendências Urgentes"
          icon={<AlertTriangle size={24} className="text-rose-600" />}
          color="bg-rose-50"
        />
        <StatCard
          title="Vigência 2025"
          value={filteredAgreements.length}
          sub="Contratos Ativos"
          icon={<FileText size={24} className="text-amber-600" />}
          color="bg-amber-50"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Gráfico Principal de Recursos */}
        <div className="lg:col-span-2 bg-white p-10 rounded-[3rem] shadow-xl shadow-slate-200/50 border border-slate-50">
          <div className="flex items-center justify-between mb-10">
            <div>
              <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">Fluxo de Captação</h3>
              <p className="text-xs text-slate-400 font-medium italic">Valores expressos em Milhares (R$)</p>
            </div>
            <div className="flex items-center space-x-6">
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-indigo-600 rounded-full shadow-[0_0_10px_rgba(79,70,229,0.4)]"></div>
                <span className="text-[10px] font-black uppercase text-slate-500">Captação</span>
              </div>
              <div className="flex items-center space-x-2">
                <div className="w-3 h-3 bg-emerald-500 rounded-full shadow-[0_0_10px_rgba(16,185,129,0.4)]"></div>
                <span className="text-[10px] font-black uppercase text-slate-500">Execução</span>
              </div>
            </div>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorCap" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.15} />
                    <stop offset="95%" stopColor="#4f46e5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }} dy={15} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#94a3b8', fontSize: 10, fontWeight: 700 }} />
                <Tooltip
                  contentStyle={{ borderRadius: '24px', border: 'none', boxShadow: '0 25px 50px -12px rgb(0 0 0 / 0.15)', padding: '16px' }}
                />
                <Area type="monotone" dataKey="captação" stroke="#4f46e5" strokeWidth={5} fillOpacity={1} fill="url(#colorCap)" />
                <Area type="monotone" dataKey="execução" stroke="#10b981" strokeWidth={5} fillOpacity={0} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Widget PAP/MAC Direcionado */}
        <div className="bg-slate-900 text-white p-10 rounded-[3rem] shadow-2xl relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-32 h-32 bg-indigo-500/10 rounded-full -mr-16 -mt-16 blur-2xl group-hover:bg-indigo-500/20 transition-all"></div>
          <div className="relative z-10 flex flex-col h-full">
            <h3 className="text-sm font-black uppercase tracking-widest text-indigo-400 mb-8">Teto Financeiro Mensal</h3>

            <div className="space-y-10 flex-1">
              <div>
                <div className="flex justify-between items-end mb-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Limite PAP</label>
                  <span className="text-xs font-black text-emerald-400">85% Utilizado</span>
                </div>
                <div className="h-4 w-full bg-white/5 rounded-full overflow-hidden p-0.5">
                  <div className="h-full bg-emerald-500 w-[85%] rounded-full shadow-[0_0_20px_rgba(16,185,129,0.5)]"></div>
                </div>
                <p className="text-2xl font-black mt-3">R$ 1.250.000,00</p>
              </div>

              <div>
                <div className="flex justify-between items-end mb-3">
                  <label className="text-[10px] font-black uppercase tracking-widest text-slate-400">Limite MAC</label>
                  <span className="text-xs font-black text-amber-400">42% Utilizado</span>
                </div>
                <div className="h-4 w-full bg-white/5 rounded-full overflow-hidden p-0.5">
                  <div className="h-full bg-amber-500 w-[42%] rounded-full shadow-[0_0_20px_rgba(245,158,11,0.5)]"></div>
                </div>
                <p className="text-2xl font-black mt-3">R$ 3.890.000,00</p>
              </div>
            </div>

            <button
              onClick={() => navigate('/pap-mac')}
              className="mt-12 w-full py-5 bg-white/10 hover:bg-white/20 border border-white/10 rounded-2xl text-[10px] font-black uppercase tracking-widest transition-all shadow-lg"
            >
              Ver Detalhamento PAP/MAC
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Widget Comunicados Oficiais */}
        <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <div className="bg-indigo-600 p-2 rounded-xl text-white">
                <Megaphone size={18} />
              </div>
              <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">Mural ASSP</h3>
            </div>
            <button onClick={() => navigate('/announcements')} className="text-[10px] font-black uppercase text-indigo-600 hover:underline flex items-center">
              Ver Tudo <ExternalLink size={12} className="ml-1" />
            </button>
          </div>

          <div className="space-y-4">
            {announcements.slice(0, 2).map(ann => (
              <div key={ann.id} className="p-5 bg-slate-50 border border-slate-100 rounded-[1.5rem] hover:border-indigo-200 transition-all cursor-pointer group" onClick={() => navigate('/announcements')}>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[8px] font-black text-indigo-500 uppercase tracking-widest bg-white px-2 py-1 rounded-full border border-slate-100">{ann.author}</span>
                  <span className="text-[8px] font-bold text-slate-400">{new Date(ann.date).toLocaleDateString('pt-BR')}</span>
                </div>
                <h4 className="font-black text-slate-800 text-sm uppercase group-hover:text-indigo-600 transition-colors">{ann.title}</h4>
                <p className="text-xs text-slate-500 mt-1 line-clamp-2 leading-relaxed">{ann.content}</p>
              </div>
            ))}
            {announcements.length === 0 && <p className="text-center py-10 text-slate-400 font-bold uppercase text-[10px]">Sem novos informes.</p>}
          </div>
        </div>

        {/* Widget Alertas Próximos */}
        <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
          <div className="flex items-center justify-between mb-6">
            <div className="flex items-center space-x-3">
              <div className="bg-rose-600 p-2 rounded-xl text-white">
                <Bell size={18} />
              </div>
              <h3 className="text-lg font-black text-slate-900 uppercase tracking-tight">Atenção Crítica</h3>
            </div>
            <button onClick={() => navigate('/alerts')} className="text-[10px] font-black uppercase text-rose-600 hover:underline">Monitorar Prazos</button>
          </div>

          <div className="space-y-3">
            {filteredAlerts.slice(0, 3).map(alert => (
              <div key={alert.id} className="p-4 flex items-center justify-between bg-rose-50/50 border border-rose-100 rounded-2xl hover:bg-rose-50 transition-all cursor-pointer" onClick={() => navigate('/alerts')}>
                <div className="flex items-center space-x-4">
                  <div className="bg-white p-2 rounded-xl text-rose-600 shadow-sm">
                    <Clock size={18} />
                  </div>
                  <div>
                    <p className="text-xs font-black text-slate-800 uppercase leading-none mb-1">{alert.title}</p>
                    <p className="text-[10px] font-bold text-rose-500">Vence em {new Date(alert.dueDate).toLocaleDateString('pt-BR')}</p>
                  </div>
                </div>
                <div className="p-2 bg-white rounded-full text-slate-300">
                  <ChevronRight size={16} />
                </div>
              </div>
            ))}
            {filteredAlerts.length === 0 && (
              <div className="py-12 text-center">
                <ShieldCheck size={40} className="mx-auto text-emerald-100 mb-2" />
                <p className="text-[10px] font-black text-emerald-600 uppercase">Tudo em dia!</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
