import React, { useState } from 'react';
import { useData } from '../DataContext';
import {
  DollarSign, History, TrendingUp, Info, Plus, X, Save,
  Trash2, Edit2, CheckCircle2, Search, ArrowUpRight,
  Activity, Calendar, Filter, PieChart, Wallet, AlertCircle,
  FileText
} from 'lucide-react';
import { PapMacLimit, UserRole } from '../types';
import { useAuth } from '../App';

// ─────────────────────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────────────────────

const formatCurrency = (val: number) =>
  new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(
    isNaN(val) ? 0 : val
  );

const safePercent = (used: number, total: number): number => {
  if (!total || isNaN(total) || isNaN(used)) return 0;
  return Math.min((used / total) * 100, 100);
};

const safeDate = (dateStr: string | undefined | null): string => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  return isNaN(d.getTime()) ? '—' : d.toLocaleDateString('pt-BR');
};

// ─────────────────────────────────────────────────────────────
// SUMMARY CARD
// ─────────────────────────────────────────────────────────────

const SummaryCard: React.FC<{
  title: string;
  value: number;
  icon: React.ReactNode;
  color: string;
  subtitle: string;
}> = ({ title, value, icon, color, subtitle }) => (
  <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-100 flex flex-col justify-between hover:shadow-lg transition-all">
    <div className="flex items-center justify-between mb-4">
      <div className={`p-3 rounded-2xl ${color} shadow-sm`}>{icon}</div>
      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{title}</span>
    </div>
    <div>
      <h3 className="text-xl font-black text-slate-900">{formatCurrency(value)}</h3>
      <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase">{subtitle}</p>
    </div>
  </div>
);

// ─────────────────────────────────────────────────────────────
// PAGE
// ─────────────────────────────────────────────────────────────

const PapMacPage: React.FC = () => {
  const {
    papMacLimits, municipalities, proposals, agreements,
    addPapMacLimit, updatePapMacLimit, deletePapMacLimit
  } = useData();
  const { user } = useAuth();

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingLimit, setEditingLimit] = useState<PapMacLimit | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [munFilter, setMunFilter] = useState<string>('ALL');

  const isAdmin =
    user?.role === UserRole.ASSESSORIA_ADMIN ||
    user?.role === UserRole.COLABORADOR_ASSP;

  const [formData, setFormData] = useState<Partial<PapMacLimit>>({
    municipalityId: user?.municipalityId || 'm1',
    competencia: '',
    limitePAP: 0,
    limiteMAC: 0,
    fonte: '',
    observacoes: '',
  });

  // ── Modal ────────────────────────────────────────────────────

  const handleOpenModal = (l?: PapMacLimit) => {
    if (l) {
      setEditingLimit(l);
      setFormData(l);
    } else {
      setEditingLimit(null);
      setFormData({
        municipalityId: user?.municipalityId || 'm1',
        competencia: '',
        limitePAP: 0,
        limiteMAC: 0,
        fonte: '',
        observacoes: '',
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (editingLimit) {
      updatePapMacLimit({
        ...(formData as PapMacLimit),
        updatedAt: new Date().toISOString(),
      });
    } else {
      const newLimit: PapMacLimit = {
        ...(formData as PapMacLimit),
        id: crypto.randomUUID(),
        updatedAt: new Date().toISOString(),
      };
      addPapMacLimit(newLimit);
    }
    setIsModalOpen(false);
  };

  const handleDelete = (id: string) => {
    if (window.confirm('Deseja realmente excluir este registro?')) {
      deletePapMacLimit(id);
    }
  };

  // ── Cálculo de uso ───────────────────────────────────────────

  const normalizePortaria = (str: string) => str.replace(/\D/g, '');

  const calculateUsage = (
    municipalityId: string,
    type: 'PAP' | 'MAC',
    portaria?: string
  ): number => {
    const portariaNorm = portaria ? normalizePortaria(portaria) : '';

    const propSum = proposals
      .filter(p =>
        p.municipalityId === municipalityId &&
        p.vinculoOrcamentario === type &&
        (!portariaNorm || (p.portaria && normalizePortaria(p.portaria) === portariaNorm))
      )
      .reduce((acc, curr) => acc + (Number(curr.valorTotal) || 0), 0);

    const aggSum = agreements
      .filter(a =>
        a.municipalityId === municipalityId &&
        a.vinculoOrcamentario === type &&
        (!portariaNorm || (a.portaria && normalizePortaria(a.portaria) === portariaNorm))
      )
      .reduce((acc, curr) => acc + (Number(curr.valorTotal) || 0), 0);

    return propSum + aggSum;
  };

  // ── Filtros ──────────────────────────────────────────────────

  const filteredLimits = papMacLimits.filter(l => {
    const municipality = municipalities.find(m => m.id === l.municipalityId);
    const matchesSearch =
      (municipality?.nome?.toLowerCase() || '').includes(searchTerm.toLowerCase()) ||
      (l.fonte?.toLowerCase() || '').includes(searchTerm.toLowerCase());

    const matchesMun = isAdmin
      ? (munFilter === 'ALL' || l.municipalityId === munFilter)
      : l.municipalityId === user?.municipalityId;

    return matchesSearch && matchesMun;
  });

  // ── Totais consolidados ──────────────────────────────────────

  const totalPapTeto = filteredLimits.reduce((acc, curr) => acc + (Number(curr.limitePAP) || 0), 0);
  const totalMacTeto = filteredLimits.reduce((acc, curr) => acc + (Number(curr.limiteMAC) || 0), 0);
  const totalPapUsado = filteredLimits.reduce(
    (acc, curr) => acc + calculateUsage(curr.municipalityId, 'PAP', curr.fonte), 0
  );
  const totalMacUsado = filteredLimits.reduce(
    (acc, curr) => acc + calculateUsage(curr.municipalityId, 'MAC', curr.fonte), 0
  );

  // ─────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────

  return (
    <div className="space-y-8 pb-10">

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-black text-slate-800 tracking-tighter uppercase">
            Tetos Orçamentários
          </h1>
          <p className="text-slate-500 font-medium">
            Gestão e controle de saldos PAP e MAC por competência.
          </p>
        </div>
        {(isAdmin || user?.role === UserRole.SECRETARIO) && (
          <button
            onClick={() => handleOpenModal()}
            className="bg-indigo-600 text-white px-8 py-4 rounded-2xl font-black uppercase tracking-widest text-xs flex items-center space-x-2 shadow-xl shadow-indigo-100 hover:bg-indigo-700 transition-all"
          >
            <Plus size={20} />
            <span>Novo Teto Financeiro</span>
          </button>
        )}
      </div>

      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <SummaryCard
          title="Teto PAP Global"
          value={totalPapTeto}
          icon={<Activity size={20} />}
          color="bg-emerald-100 text-emerald-600"
          subtitle={`${safePercent(totalPapUsado, totalPapTeto).toFixed(1)}% Consumido`}
        />
        <SummaryCard
          title="Teto MAC Global"
          value={totalMacTeto}
          icon={<TrendingUp size={20} />}
          color="bg-indigo-100 text-indigo-600"
          subtitle={`${safePercent(totalMacUsado, totalMacTeto).toFixed(1)}% Consumido`}
        />
        <SummaryCard
          title="Saldo PAP Livre"
          value={totalPapTeto - totalPapUsado}
          icon={<Wallet size={20} />}
          color="bg-slate-100 text-slate-600"
          subtitle="Disponível p/ Empenho"
        />
        <SummaryCard
          title="Saldo MAC Livre"
          value={totalMacTeto - totalMacUsado}
          icon={<PieChart size={20} />}
          color="bg-slate-100 text-slate-600"
          subtitle="Disponível p/ Empenho"
        />
      </div>

      {/* Barra de Busca */}
      <div className="bg-white p-4 rounded-[1.5rem] shadow-sm border border-slate-100 flex flex-col md:flex-row gap-4">
        <div className="flex-1 relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input
            type="text"
            placeholder="Buscar por prefeitura ou portaria..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-slate-50 border-none rounded-xl font-bold text-slate-600 focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        {isAdmin && (
          <select
            value={munFilter}
            onChange={e => setMunFilter(e.target.value)}
            className="px-4 py-2 bg-slate-50 border-none rounded-xl font-bold text-slate-600 focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">Todas Prefeituras</option>
            {municipalities.map(m => (
              <option key={m.id} value={m.id}>{m.nome}</option>
            ))}
          </select>
        )}

        <div className="flex items-center space-x-2 bg-slate-50 px-4 py-2 rounded-xl border border-slate-100">
          <Calendar size={18} className="text-slate-400" />
          <span className="text-xs font-black uppercase text-slate-500 tracking-widest">Comp. Atuais</span>
        </div>
      </div>

      {/* Cards de Limite */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
        {filteredLimits.map(item => {
          const usedPAP = calculateUsage(item.municipalityId, 'PAP', item.fonte);
          const usedMAC = calculateUsage(item.municipalityId, 'MAC', item.fonte);
          const balancePAP = (Number(item.limitePAP) || 0) - usedPAP;
          const balanceMAC = (Number(item.limiteMAC) || 0) - usedMAC;
          const percPAP = safePercent(usedPAP, Number(item.limitePAP) || 0);
          const percMAC = safePercent(usedMAC, Number(item.limiteMAC) || 0);

          return (
            <div
              key={item.id}
              className="bg-white rounded-[2.5rem] shadow-sm border border-slate-100 overflow-hidden hover:shadow-2xl transition-all group flex flex-col"
            >
              {/* Cabeçalho escuro */}
              <div className="bg-slate-900 p-8 text-white">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="flex items-center space-x-2 mb-1">
                      <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></div>
                      <span className="text-[10px] font-black uppercase tracking-[0.2em] text-indigo-400">
                        Monitoramento Ativo
                      </span>
                    </div>
                    <h3 className="text-2xl font-black uppercase tracking-tight leading-none">
                      {municipalities.find(m => m.id === item.municipalityId)?.nome ?? '—'}
                    </h3>
                  </div>
                  <div className="flex space-x-2">
                    {isAdmin && (
                      <>
                        <button
                          onClick={() => handleOpenModal(item)}
                          className="p-3 bg-white/5 hover:bg-white/10 rounded-2xl text-slate-400 hover:text-white transition-all"
                        >
                          <Edit2 size={18} />
                        </button>
                        <button
                          onClick={() => handleDelete(item.id)}
                          className="p-3 bg-white/5 hover:bg-rose-500/10 rounded-2xl text-slate-400 hover:text-rose-400 transition-all"
                        >
                          <Trash2 size={18} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 mt-6">
                  <div className="bg-white/10 px-3 py-1.5 rounded-lg border border-white/10 flex items-center space-x-2">
                    <Calendar size={14} className="text-indigo-400" />
                    <span className="text-[10px] font-black uppercase tracking-widest">
                      Comp: {item.competencia || '—'}
                    </span>
                  </div>
                  <div className="bg-white/10 px-3 py-1.5 rounded-lg border border-white/10 flex items-center space-x-2">
                    <FileText size={14} className="text-emerald-400" />
                    <span className="text-[10px] font-black uppercase tracking-widest">
                      {item.fonte || '—'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Corpo */}
              <div className="p-10 space-y-10 flex-1">

                {/* PAP */}
                <div className="space-y-5">
                  <div className="flex justify-between items-end">
                    <div>
                      <div className="flex items-center space-x-2 mb-1">
                        <Activity size={14} className="text-emerald-600" />
                        <label className="text-[10px] text-emerald-600 font-black uppercase tracking-[0.2em]">
                          Teto PAP
                        </label>
                      </div>
                      <p className="text-3xl font-black text-slate-900 leading-none">
                        {formatCurrency(Number(item.limitePAP) || 0)}
                      </p>
                    </div>
                    <div className="text-right">
                      <label className="block text-[10px] text-slate-400 font-black uppercase tracking-widest mb-1">
                        Saldo Livre
                      </label>
                      <div className={`text-xl font-black px-4 py-1 rounded-xl inline-block ${balancePAP < 0 ? 'bg-rose-50 text-rose-600 border border-rose-100' : 'bg-emerald-50 text-emerald-700 border border-emerald-100'}`}>
                        {formatCurrency(balancePAP)}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="h-4 w-full bg-slate-100 rounded-full overflow-hidden p-1 border border-slate-200">
                      <div
                        className={`h-full rounded-full transition-all duration-1000 ${percPAP > 90 ? 'bg-rose-500' : percPAP > 70 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                        style={{ width: `${percPAP}%` }}
                      />
                    </div>
                    <div className="flex justify-between items-center px-1">
                      <span className="text-[10px] font-black text-slate-400 uppercase">
                        Utilizado: {formatCurrency(usedPAP)}
                      </span>
                      <div className="flex items-center space-x-1">
                        <span className={`text-[10px] font-black uppercase ${percPAP > 90 ? 'text-rose-600' : 'text-slate-500'}`}>
                          {percPAP.toFixed(1)}% Consumido
                        </span>
                        {percPAP > 90 && <AlertCircle size={12} className="text-rose-600 animate-bounce" />}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-100" />

                {/* MAC */}
                <div className="space-y-5">
                  <div className="flex justify-between items-end">
                    <div>
                      <div className="flex items-center space-x-2 mb-1">
                        <TrendingUp size={14} className="text-indigo-600" />
                        <label className="text-[10px] text-indigo-600 font-black uppercase tracking-[0.2em]">
                          Teto MAC
                        </label>
                      </div>
                      <p className="text-3xl font-black text-slate-900 leading-none">
                        {formatCurrency(Number(item.limiteMAC) || 0)}
                      </p>
                    </div>
                    <div className="text-right">
                      <label className="block text-[10px] text-slate-400 font-black uppercase tracking-widest mb-1">
                        Saldo Livre
                      </label>
                      <div className={`text-xl font-black px-4 py-1 rounded-xl inline-block ${balanceMAC < 0 ? 'bg-rose-50 text-rose-600 border border-rose-100' : 'bg-indigo-50 text-indigo-700 border border-indigo-100'}`}>
                        {formatCurrency(balanceMAC)}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <div className="h-4 w-full bg-slate-100 rounded-full overflow-hidden p-1 border border-slate-200">
                      <div
                        className={`h-full rounded-full transition-all duration-1000 ${percMAC > 90 ? 'bg-rose-500' : percMAC > 70 ? 'bg-amber-500' : 'bg-indigo-600'}`}
                        style={{ width: `${percMAC}%` }}
                      />
                    </div>
                    <div className="flex justify-between items-center px-1">
                      <span className="text-[10px] font-black text-slate-400 uppercase">
                        Utilizado: {formatCurrency(usedMAC)}
                      </span>
                      <div className="flex items-center space-x-1">
                        <span className={`text-[10px] font-black uppercase ${percMAC > 90 ? 'text-rose-600' : 'text-slate-500'}`}>
                          {percMAC.toFixed(1)}% Consumido
                        </span>
                        {percMAC > 90 && <AlertCircle size={12} className="text-rose-600 animate-bounce" />}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Observações */}
                {item.observacoes && (
                  <div className="p-6 bg-amber-50 rounded-3xl border border-amber-100 flex items-start space-x-4">
                    <Info size={20} className="text-amber-500 shrink-0 mt-0.5" />
                    <div className="flex-1">
                      <p className="text-[10px] font-black text-amber-800 uppercase tracking-widest mb-1">
                        Notas da Competência
                      </p>
                      <p className="text-xs text-amber-700 leading-relaxed font-medium">
                        "{item.observacoes}"
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Rodapé */}
              <div className="px-10 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                  Atualizado em: {safeDate(item.updatedAt)}
                </span>
                <button className="flex items-center space-x-1 text-indigo-600 hover:text-indigo-800 transition-colors">
                  <span className="text-[9px] font-black uppercase tracking-widest">Ver Histórico</span>
                  <ArrowUpRight size={12} />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md">
          <div className="bg-white rounded-[2.5rem] w-full max-w-lg shadow-2xl overflow-hidden flex flex-col">
            <div className="p-8 border-b flex justify-between items-center bg-slate-50">
              <div className="flex items-center space-x-4">
                <div className="bg-indigo-600 p-3 rounded-2xl text-white shadow-lg shadow-indigo-200">
                  <Wallet size={24} />
                </div>
                <h2 className="text-xl font-black uppercase tracking-tight">
                  {editingLimit ? 'Editar Limite' : 'Novo Lançamento Teto'}
                </h2>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-3 hover:bg-slate-200 rounded-full transition-all"
              >
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-10 space-y-6 overflow-y-auto max-h-[70vh]">
              <div className="space-y-6">

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">
                    Município Beneficiário
                  </label>
                  <select
                    disabled={!isAdmin}
                    value={formData.municipalityId}
                    onChange={e => setFormData({ ...formData, municipalityId: e.target.value })}
                    className="w-full px-5 py-4 rounded-2xl bg-slate-100 border-none font-bold text-slate-700"
                  >
                    {municipalities.map(m => (
                      <option key={m.id} value={m.id}>{m.nome}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">
                      Competência (AAAAMM)
                    </label>
                    <input
                      required
                      placeholder="202501"
                      value={formData.competencia}
                      onChange={e => setFormData({ ...formData, competencia: e.target.value })}
                      className="w-full px-5 py-4 rounded-2xl bg-slate-100 border-none font-black text-indigo-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">
                      Portaria de Referência
                    </label>
                    <input
                      required
                      placeholder="GM/MS 456/2025"
                      value={formData.fonte}
                      onChange={e => setFormData({ ...formData, fonte: e.target.value })}
                      className="w-full px-5 py-4 rounded-2xl bg-slate-100 border-none font-bold"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-6">
                  <div className="p-6 bg-emerald-50 rounded-[2rem] border border-emerald-100">
                    <label className="block text-[10px] font-black text-emerald-700 uppercase mb-2 tracking-widest">
                      Teto PAP (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={formData.limitePAP}
                      onChange={e => setFormData({ ...formData, limitePAP: Number(e.target.value) })}
                      className="w-full bg-transparent border-b-2 border-emerald-200 focus:border-emerald-500 py-1 font-black text-xl text-emerald-900 outline-none"
                    />
                  </div>
                  <div className="p-6 bg-indigo-50 rounded-[2rem] border border-indigo-100">
                    <label className="block text-[10px] font-black text-indigo-700 uppercase mb-2 tracking-widest">
                      Teto MAC (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      required
                      value={formData.limiteMAC}
                      onChange={e => setFormData({ ...formData, limiteMAC: Number(e.target.value) })}
                      className="w-full bg-transparent border-b-2 border-indigo-200 focus:border-indigo-500 py-1 font-black text-xl text-indigo-900 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2 tracking-widest">
                    Observações Técnicas
                  </label>
                  <textarea
                    rows={3}
                    value={formData.observacoes}
                    onChange={e => setFormData({ ...formData, observacoes: e.target.value })}
                    className="w-full px-5 py-4 rounded-2xl bg-slate-100 border-none font-medium"
                    placeholder="Justificativa de alteração ou notas de repasse..."
                  />
                </div>
              </div>

              <div className="pt-6 border-t flex justify-end">
                <button
                  type="submit"
                  className="bg-indigo-600 text-white px-12 py-5 rounded-2xl font-black uppercase tracking-widest flex items-center space-x-3 shadow-2xl shadow-indigo-200 hover:bg-indigo-700 transition-all"
                >
                  <Save size={20} />
                  <span>{editingLimit ? 'Salvar Alterações' : 'Lançar no Sistema'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default PapMacPage;
