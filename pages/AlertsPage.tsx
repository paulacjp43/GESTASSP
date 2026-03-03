
import React, { useState } from 'react';
import {
  Bell, CheckCircle, Clock, AlertTriangle,
  Filter, Search, ArrowRight, User, Building2, Trash2
} from 'lucide-react';
import { useData } from '../DataContext';
import { AlertStatus, UserRole } from '../types';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../App';

const AlertsPage: React.FC = () => {
  const {
    alerts, municipalities, proposals, agreements,
    processAlertsRoutine, resolveAlert, deleteAlert,
    deleteAllAlerts, batchDeleteAlerts, oficioStatus
  } = useData();
  const { user } = useAuth();
  const [filter, setFilter] = useState<string>('ALL');
  const [muniFilter, setMuniFilter] = useState<string>('ALL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const navigate = useNavigate();

  const isAdmin = user?.role === UserRole.ASSESSORIA_ADMIN;
  const isProcessing = oficioStatus === 'Processando alertas...';

  const filteredAlerts = alerts.filter(a => {
    const matchesTenant = isAdmin || a.municipalityId === user?.municipalityId;
    const matchesFilter = filter === 'ALL' || a.status === filter;
    const matchesMuni = muniFilter === 'ALL' || a.municipalityId === muniFilter;
    return matchesTenant && matchesFilter && matchesMuni;
  });

  const getStatusStyle = (status: AlertStatus) => {
    switch (status) {
      case AlertStatus.ATIVO: return 'bg-amber-100 text-amber-700 border-amber-200';
      case AlertStatus.RESOLVIDO: return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      default: return 'bg-slate-100 text-slate-700 border-slate-200';
    }
  };

  const handleGoToDetails = (entityType: 'PROPOSAL' | 'AGREEMENT', entityId: string) => {
    const route = entityType === 'PROPOSAL' ? `/proposals/${entityId}` : `/agreements/${entityId}`;
    navigate(route);
  };

  const handleResolve = (id: string) => {
    if (window.confirm("Deseja marcar este alerta como resolvido?")) {
      resolveAlert(id);
    }
  };

  const handleDelete = (id: string) => {
    if (window.confirm("Deseja excluir permanentemente este alerta?")) {
      deleteAlert(id);
    }
  };

  const handleDeleteSelected = async () => {
    if (selectedIds.length === 0) return;
    if (window.confirm(`Deseja excluir permanentemente os ${selectedIds.length} alertas selecionados?`)) {
      try {
        await batchDeleteAlerts(selectedIds);
        setSelectedIds([]);
        alert('Alertas excluídos com sucesso!');
      } catch (err: any) {
        alert(err.message);
      }
    }
  };

  const handleDeleteAll = async () => {
    if (window.confirm("ATENÇÃO: Deseja excluir PERMANENTEMENTE TODOS OS ALERTAS do sistema? Esta ação não pode ser desfeita.")) {
      try {
        await deleteAllAlerts();
        setSelectedIds([]);
        alert('Todos os alertas foram excluídos!');
      } catch (err: any) {
        alert(err.message);
      }
    }
  };

  const toggleSelect = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredAlerts.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredAlerts.map(a => a.id));
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      if (!dateStr || String(dateStr).toLowerCase().includes('invalid')) return '---';
      const str = String(dateStr).trim();

      // Já está em dd/mm/aaaa ✅
      if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) return str;

      // Qualquer x/y/aaaa — detecta se é MM/DD (americano) pelo "dia" > 12
      const slashMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
      if (slashMatch) {
        const [, a, b, y] = slashMatch;
        if (parseInt(b) > 12) {
          // a = mês, b = dia → formato americano confirmado
          return `${b.padStart(2, '0')}/${a.padStart(2, '0')}/${y}`;
        }
        // Ambíguo: assume padrão BR (dd/mm)
        return `${a.padStart(2, '0')}/${b.padStart(2, '0')}/${y}`;
      }

      // ISO aaaa-mm-dd → dd/mm/aaaa
      const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if (isoMatch) {
        const [, y, m, d] = isoMatch;
        return `${d}/${m}/${y}`;
      }

      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return str; // Retorna original se não conseguir parsear mas não for inválido

      return d.toLocaleDateString('pt-BR');
    } catch {
      return '---';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Alertas e Notificações</h1>
          <p className="text-slate-500">Controle de prazos críticos de vigência e cláusulas suspensivas.</p>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={processAlertsRoutine}
            disabled={isProcessing}
            className={`${isProcessing ? 'bg-slate-400 cursor-not-allowed' : 'bg-indigo-600 hover:bg-indigo-700'} text-white px-4 py-2 rounded-lg text-sm font-medium transition-colors flex items-center space-x-2`}
          >
            <Clock size={16} className={isProcessing ? 'animate-spin' : ''} />
            <span>{isProcessing ? 'Processando...' : 'Processar Rotina de Alertas'}</span>
          </button>

          {isAdmin && (
            <button
              onClick={handleDeleteAll}
              className="bg-rose-100 text-rose-700 px-4 py-2 rounded-lg text-sm font-bold hover:bg-rose-200 transition-colors flex items-center space-x-2"
            >
              <Trash2 size={16} />
              <span>Excluir Tudo</span>
            </button>
          )}
        </div>
      </div>

      <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-100 space-y-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center space-x-2">
            <Filter className="text-slate-400" size={20} />
            <div className="flex space-x-2">
              {['ALL', 'ATIVO', 'RESOLVIDO'].map(st => (
                <button
                  key={st}
                  onClick={() => setFilter(st)}
                  className={`px-4 py-1.5 rounded-full text-xs font-bold transition-all ${filter === st ? 'bg-indigo-600 text-white shadow-md' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                    }`}
                >
                  {st === 'ALL' ? 'Todos' : st}
                </button>
              ))}
            </div>
          </div>

          <div className="h-6 w-px bg-slate-200 hidden md:block"></div>

          <div className="flex items-center space-x-2">
            <Building2 className="text-slate-400" size={18} />
            <select
              value={muniFilter}
              onChange={(e) => setMuniFilter(e.target.value)}
              className="bg-slate-100 border-none rounded-lg text-xs font-bold px-3 py-1.5 text-slate-600 focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">Todos os Municípios</option>
              {municipalities.map(m => (
                <option key={m.id} value={m.id}>{m.nome}</option>
              ))}
            </select>
          </div>
        </div>

        {filteredAlerts.length > 0 && (
          <div className="flex items-center justify-between pt-2 border-t border-slate-50">
            <div className="flex items-center space-x-4">
              <label className="flex items-center space-x-2 cursor-pointer group">
                <input
                  type="checkbox"
                  checked={selectedIds.length === filteredAlerts.length && filteredAlerts.length > 0}
                  onChange={toggleSelectAll}
                  className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-4 w-4"
                />
                <span className="text-xs font-bold text-slate-500 group-hover:text-slate-700 transition-colors">Selecionar Todos</span>
              </label>

              {selectedIds.length > 0 && (
                <span className="text-xs font-black text-indigo-600 bg-indigo-50 px-3 py-1 rounded-full animate-pulse">
                  {selectedIds.length} selecionado(s)
                </span>
              )}
            </div>

            {selectedIds.length > 0 && (
              <button
                onClick={handleDeleteSelected}
                className="flex items-center space-x-2 bg-rose-600 text-white px-4 py-1.5 rounded-lg text-xs font-black uppercase tracking-widest hover:bg-rose-700 shadow-sm transition-all"
              >
                <Trash2 size={14} />
                <span>Excluir Selecionados</span>
              </button>
            )}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4">
        {filteredAlerts.map(alert => (
          <div
            key={alert.id}
            onClick={() => handleGoToDetails(alert.entityType, alert.entityId)}
            className={`p-6 bg-white rounded-2xl shadow-sm border-l-4 ${alert.alertType === 'VIGENCIA_90D' || alert.alertType === 'SUSPENSIVA_60D'
              ? 'border-l-amber-500'
              : 'border-l-rose-500'
              } flex flex-col md:flex-row md:items-center justify-between gap-4 hover:shadow-md transition-shadow cursor-pointer group relative`}
          >
            <div
              className="absolute left-0 top-0 bottom-0 w-12 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
              onClick={(e) => e.stopPropagation()}
            >
              <input
                type="checkbox"
                checked={selectedIds.includes(alert.id)}
                onChange={(e) => toggleSelect(alert.id, e as any)}
                className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 h-5 w-5 transition-transform hover:scale-110"
              />
            </div>

            <div className="flex items-start space-x-4 group-hover:pl-8 transition-all">
              <div className={`p-3 rounded-xl ${alert.alertType === 'VIGENCIA_90D' || alert.alertType === 'SUSPENSIVA_60D'
                ? 'bg-amber-50 text-amber-600'
                : 'bg-rose-50 text-rose-600'
                }`}>
                {alert.alertType === 'VIGENCIA_90D' || alert.alertType === 'SUSPENSIVA_60D' ? <Clock size={24} /> : <AlertTriangle size={24} />}
              </div>
              <div>
                <div className="flex items-center space-x-2">
                  <h3 className="font-bold text-slate-800">{alert.title}</h3>
                  <span className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest border ${getStatusStyle(alert.status)}`}>
                    {alert.status}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                  <span className="text-xs font-black text-indigo-600 uppercase bg-indigo-50 px-2 py-0.5 rounded">
                    {alert.entityType === 'AGREEMENT'
                      ? `Convênio: ${agreements.find(a => a.id === alert.entityId)?.agreementNumber || '---'}`
                      : `Proposta: ${proposals.find(p => p.id === alert.entityId)?.proposalNumber || '---'}`
                    }
                  </span>
                  <p className="text-sm text-slate-500">
                    Vencimento previsto: <span className="font-bold text-slate-700">{formatDate(alert.dueDate)}</span>
                  </p>
                </div>
                <div className="flex items-center space-x-4 mt-2">
                  <span className="text-xs text-slate-400 flex items-center">
                    <Building2 size={14} className="mr-1" />
                    {municipalities.find(m => m.id === alert.municipalityId)?.nome}
                  </span>
                  <span className="text-xs text-slate-400 flex items-center">
                    <User size={14} className="mr-1" />
                    Atribuído ao Gestor
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center space-x-3 shrink-0">
              {alert.status === AlertStatus.ATIVO && (
                <button
                  onClick={(e) => { e.stopPropagation(); handleResolve(alert.id); }}
                  className="p-2 text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                  title="Marcar como resolvido"
                >
                  <CheckCircle size={22} />
                </button>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); handleDelete(alert.id); }}
                className="p-2 text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                title="Excluir alerta"
              >
                <Trash2 size={22} />
              </button>
              <button
                onClick={(e) => { e.stopPropagation(); handleGoToDetails(alert.entityType, alert.entityId); }}
                className="flex items-center space-x-2 bg-slate-100 text-slate-700 px-4 py-2 rounded-lg text-sm font-semibold hover:bg-slate-200 transition-colors group-hover:bg-indigo-600 group-hover:text-white"
              >
                <span>Ver Detalhes</span>
                <ArrowRight size={16} />
              </button>
            </div>
          </div>
        ))}

        {filteredAlerts.length === 0 && (
          <div className="bg-white p-20 text-center rounded-2xl border border-dashed border-slate-300">
            <div className="bg-slate-50 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-300">
              <Bell size={40} />
            </div>
            <p className="text-slate-500 font-medium">Nenhum alerta pendente nesta categoria.</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default AlertsPage;
