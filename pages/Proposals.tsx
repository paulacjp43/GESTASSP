import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Search, Plus, Eye, Edit2, Trash2, X, Save,
  Database, Globe, RefreshCw, Loader2, CheckCircle,
  FileText, AlertCircle, Square, CheckSquare, Trash
} from 'lucide-react';
import { useData } from '../DataContext';
import {
  ProposalStatus, Proposal, UserRole,
  InstrumentoEsfera, InstrumentoSistema,
  VinculoOrcamentario, InstrumentoTipo
} from '../types';
import { useAuth } from '../App';
import { parseProposalFromText } from '../services/ProposalParser';
import { findFolder, listFiles } from '../services/DriveService';

// ─────────────────────────────────────────────────────────────
// CONSTANTES
// ─────────────────────────────────────────────────────────────
const SISTEMAS_VALIDOS: InstrumentoSistema[] = ['INVESTSUS', 'SISMOB', 'SIMEC', 'Transferegov', 'Outros'];
const TIPOS_VALIDOS: InstrumentoTipo[] = ['Emenda', 'Emenda Impositiva', 'Emenda de Bancada', 'Programa', 'Outros'];

const toSistema = (v?: string): InstrumentoSistema =>
  SISTEMAS_VALIDOS.includes(v as InstrumentoSistema) ? (v as InstrumentoSistema) : 'Outros';

const toTipo = (v?: string): InstrumentoTipo =>
  TIPOS_VALIDOS.includes(v as InstrumentoTipo) ? (v as InstrumentoTipo) : 'Outros';

const formatBRL = (value: unknown): string => {
  const num = typeof value === 'string' ? parseFloat(value) : Number(value);
  if (isNaN(num)) return 'R$ —';
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(num);
};

// ─────────────────────────────────────────────────────────────
// COMPONENTE PRINCIPAL
// ─────────────────────────────────────────────────────────────
const Proposals: React.FC = () => {
  const {
    proposals, municipalities,
    addProposal, updateProposal, deleteProposal, batchAddProposals
  } = useData();
  const { user } = useAuth();

  // ── Filtros ───────────────────────────────────────────────
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [munFilter, setMunFilter] = useState<string>('ALL');

  // ── Seleção múltipla ──────────────────────────────────────
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // ── Modais ────────────────────────────────────────────────
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);

  // ── Sync ──────────────────────────────────────────────────
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStep, setSyncStep] = useState<'IDLE' | 'READING' | 'PARSING' | 'REVIEW'>('IDLE');
  const [extractedProposals, setExtractedProposals] = useState<Proposal[]>([]);
  const [syncProgress, setSyncProgress] = useState({ current: 0, total: 0, currentFile: '' });
  const [syncStats, setSyncStats] = useState({ toCreate: 0, toUpdate: 0, errors: 0 });

  // ── Formulário ────────────────────────────────────────────
  const [editingProposal, setEditingProposal] = useState<Proposal | null>(null);
  const [formData, setFormData] = useState<Partial<Proposal>>({
    id: crypto.randomUUID(),
    status: ProposalStatus.RASCUNHO,
    municipalityId: user?.municipalityId || 'm1',
    valorTotal: 0, valorConcedente: 0, contrapartida: 0,
    vinculoOrcamentario: 'NENHUM',
    esfera: 'Federal', sistema: 'INVESTSUS', tipo: 'Emenda',
    ministerioSecretaria: '', portaria: '', objeto: '',
    proposalNumber: '', programa: '', parlamentar: '', observacoes: '',
    dataCadastro: new Date().toISOString().split('T')[0],
    createdAt: new Date().toISOString(),
    responsavelUserId: user?.id || 'u1',
  });

  // ── Permissões ────────────────────────────────────────────
  const isGlobal = user?.role === UserRole.ASSESSORIA_ADMIN || user?.role === UserRole.COLABORADOR_ASSP;
  const canEdit = isGlobal || user?.role === UserRole.SECRETARIO || user?.role === UserRole.TECNICO_PREFEITURA;

  // ─────────────────────────────────────────────────────────────
  // HELPERS
  // ─────────────────────────────────────────────────────────────
  const detectVinculo = (objeto = ''): VinculoOrcamentario => {
    const t = objeto.toUpperCase();
    if (t.includes('ATENÇÃO PRIMÁRIA') || t.includes('PAP')) return 'PAP';
    if (t.includes('MÉDIA E ALTA COMPLEXIDADE') || t.includes('MAC') ||
      t.includes('CUSTEIO MAC')) return 'MAC';
    return 'NENHUM';
  };

  const createErrorProposal = (file: any, errorMsg: string): Proposal => ({
    id: crypto.randomUUID(),
    municipalityId: 'm1',
    proposalNumber: 'ERRO',
    objeto: errorMsg,
    ministerioSecretaria: 'Não identificado',
    programa: '', esfera: 'Federal',
    sistema: 'Outros' as InstrumentoSistema,
    tipo: 'Outros' as InstrumentoTipo,
    status: ProposalStatus.RASCUNHO,
    valorTotal: 0, valorConcedente: 0, contrapartida: 0,
    parlamentar: '',
    notasTecnicasASSP: `Falha ao processar: ${file.name}`,
    documentosUrl: `file_id:${file.id}`,
    dataCadastro: new Date().toISOString().split('T')[0],
    responsavelUserId: user?.id || 'u1',
    observacoes: '', createdAt: new Date().toISOString(),
    vinculoOrcamentario: 'NENHUM',
    origemRecurso: 'Drive Sync',
    portaria: '',
  });

  // ─────────────────────────────────────────────────────────────
  // AUTO-DETECT VÍNCULO
  // ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!formData.objeto) return;
    const vinculo = detectVinculo(formData.objeto);
    setFormData(prev => {
      if (vinculo === prev.vinculoOrcamentario) return prev;
      return { ...prev, vinculoOrcamentario: vinculo };
    });
  }, [formData.objeto]); // eslint-disable-line react-hooks/exhaustive-deps

  // ─────────────────────────────────────────────────────────────
  // FILTRO DA LISTA
  // ─────────────────────────────────────────────────────────────
  const filteredProposals = proposals.filter(p => {
    const matchMun = isGlobal
      ? (munFilter === 'ALL' || p.municipalityId === munFilter)
      : p.municipalityId === user?.municipalityId;
    const matchSearch = p.objeto.toLowerCase().includes(searchTerm.toLowerCase()) ||
      p.proposalNumber.toLowerCase().includes(searchTerm.toLowerCase());
    const matchStatus = statusFilter === 'ALL' || p.status === statusFilter;
    return matchMun && matchSearch && matchStatus;
  });

  // ─────────────────────────────────────────────────────────────
  // SELEÇÃO MÚLTIPLA
  // ─────────────────────────────────────────────────────────────
  const allFilteredIds = filteredProposals.map(p => p.id);
  const allSelected = allFilteredIds.length > 0 && allFilteredIds.every(id => selectedIds.has(id));
  const someSelected = allFilteredIds.some(id => selectedIds.has(id));

  const toggleSelectAll = () => {
    if (allSelected) {
      // desmarca todos
      setSelectedIds(prev => {
        const next = new Set(prev);
        allFilteredIds.forEach(id => next.delete(id));
        return next;
      });
    } else {
      // marca todos filtrados
      setSelectedIds(prev => {
        const next = new Set(prev);
        allFilteredIds.forEach(id => next.add(id));
        return next;
      });
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const handleDeleteSelected = () => {
    if (!isGlobal) { alert('Apenas administradores podem excluir registros.'); return; }
    const count = selectedIds.size;
    if (count === 0) return;
    if (!window.confirm(`Deseja excluir permanentemente ${count} proposta(s) selecionada(s)?`)) return;
    selectedIds.forEach(id => deleteProposal(id));
    setSelectedIds(new Set());
  };

  // ─────────────────────────────────────────────────────────────
  // SINCRONIZAÇÃO COM DRIVE — com UPSERT por proposalNumber
  // ─────────────────────────────────────────────────────────────
  const handleStartSync = async () => {
    setIsSyncModalOpen(true);
    setSyncStep('READING');
    setIsSyncing(true);
    setExtractedProposals([]);
    setSyncProgress({ current: 0, total: 0, currentFile: '' });
    setSyncStats({ toCreate: 0, toUpdate: 0, errors: 0 });

    try {
      const health = await fetch('http://localhost:3001/api/pdf/health').catch(() => null);
      if (!health?.ok) {
        alert('❌ Backend não responde em localhost:3001.\nRode: node --env-file=.env.local server.cjs');
        setSyncStep('IDLE'); setIsSyncing(false); setIsSyncModalOpen(false);
        return;
      }

      const foldersToSearch = ['Propostas INVESTSUS', 'Propostas Transfergov'];
      const allFiles: any[] = [];

      for (const folderName of foldersToSearch) {
        const folderId = await findFolder(folderName);
        if (folderId) {
          const query = `('${folderId}' in parents) and (mimeType = 'application/pdf' or mimeType = 'image/jpeg' or mimeType = 'image/png') and trashed = false`;
          const files = await listFiles(undefined, query);
          if (files?.length) allFiles.push(...files);
        }
      }

      if (allFiles.length === 0) {
        alert('❌ Nenhum arquivo encontrado nas pastas do Drive.');
        setSyncStep('IDLE'); setIsSyncing(false); setIsSyncModalOpen(false);
        return;
      }

      setSyncStep('PARSING');
      setSyncProgress({ current: 0, total: allFiles.length, currentFile: '' });
      const results: (Proposal & { _syncAction?: 'CREATE' | 'UPDATE' | 'ERROR' })[] = [];

      for (const [index, file] of allFiles.entries()) {
        setSyncProgress({ current: index + 1, total: allFiles.length, currentFile: file.name });

        try {
          const res = await fetch(`http://localhost:3001/api/pdf/extract-text/${file.id}`);
          if (!res.ok) {
            results.push({ ...createErrorProposal(file, `⚠️ Falha HTTP ${res.status}`), _syncAction: 'ERROR' });
            continue;
          }

          const { text: pdfText, pages } = await res.json();
          console.log(`📄 [${index + 1}/${allFiles.length}] ${file.name} — ${pdfText?.length ?? 0} chars | ${pages}p`);

          if (!pdfText || pdfText.trim().length < 50) {
            results.push({ ...createErrorProposal(file, '⚠️ PDF sem texto legível'), _syncAction: 'ERROR' });
            continue;
          }

          const extracted = parseProposalFromText(pdfText);
          const munNome = (extracted.municipioNome || '').toLowerCase().trim();
          const mun = municipalities.find(m =>
            munNome && (m.nome.toLowerCase().includes(munNome) || munNome.includes(m.nome.toLowerCase()))
          );

          const objeto = extracted.objeto || 'Objeto não identificado';
          const vinculo = (extracted.vinculoOrcamentario && extracted.vinculoOrcamentario !== 'NENHUM')
            ? extracted.vinculoOrcamentario : detectVinculo(objeto);

          const proposalNumber = extracted.proposalNumber || 'S/N';

          // ── UPSERT: verifica se já existe pelo proposalNumber ──
          const existing = proposals.find(
            p => p.proposalNumber.trim().toLowerCase() === proposalNumber.trim().toLowerCase()
          );

          const syncAction = existing ? 'UPDATE' : 'CREATE';

          results.push({
            // se existir, mantém o id original para o updateProposal funcionar
            id: existing?.id ?? crypto.randomUUID(),
            municipalityId: mun?.id || existing?.municipalityId || '',
            proposalNumber,
            objeto,
            ministerioSecretaria: extracted.ministerioSecretaria || 'Não identificado',
            programa: extracted.sistema || '',
            esfera: 'Federal' as InstrumentoEsfera,
            sistema: toSistema(extracted.sistema),
            tipo: toTipo(extracted.tipo),
            status: existing?.status ?? ProposalStatus.CADASTRADA,  // mantém status se já existe
            valorTotal: Number(extracted.valorTotal) || 0,
            valorConcedente: Number(extracted.valorConcedente || extracted.valorTotal) || 0,
            contrapartida: Number(extracted.contrapartida) || 0,
            parlamentar: extracted.parlamentar || '',
            notasTecnicasASSP: [
              `${syncAction === 'UPDATE' ? '🔄 Atualizado' : '➕ Importado'} de "${file.name}" via Parser Local.`,
              extracted.vigenciaInicio ? `Vigência: ${extracted.vigenciaInicio} → ${extracted.vigenciaFim}` : '',
            ].filter(Boolean).join('\n'),
            documentosUrl: `file_id:${file.id}`,
            dataCadastro: extracted.dataCadastro || existing?.dataCadastro || new Date().toISOString().split('T')[0],
            responsavelUserId: user?.id || 'u1',
            observacoes: existing?.observacoes || '',
            createdAt: existing?.createdAt || new Date().toISOString(),
            vinculoOrcamentario: vinculo as VinculoOrcamentario,
            origemRecurso: 'Drive Sync',
            portaria: existing?.portaria || '',
            _syncAction: syncAction,
          });

        } catch (fileErr: any) {
          console.error(`❌ ${file.name}:`, fileErr);
          results.push({ ...createErrorProposal(file, `❌ Erro: ${fileErr.message}`), _syncAction: 'ERROR' });
        }

        if (index < allFiles.length - 1)
          await new Promise(r => setTimeout(r, 300));
      }

      setExtractedProposals(results as Proposal[]);
      setSyncStats({
        toCreate: results.filter(r => r._syncAction === 'CREATE').length,
        toUpdate: results.filter(r => r._syncAction === 'UPDATE').length,
        errors: results.filter(r => r._syncAction === 'ERROR').length,
      });
      setSyncStep('REVIEW');

    } catch (err: any) {
      console.error('❌ Sync error:', err);
      alert('Erro durante a sincronização: ' + err.message);
      setSyncStep('IDLE');
      setIsSyncModalOpen(false);
    } finally {
      setIsSyncing(false);
    }
  };

  // ─────────────────────────────────────────────────────────────
  // CONFIRMAR IMPORTAÇÃO — CREATE ou UPDATE por proposalNumber
  // ─────────────────────────────────────────────────────────────
  const handleConfirmSync = async () => {
    const valid = (extractedProposals as any[]).filter(p => p._syncAction !== 'ERROR');
    const toCreate = valid.filter((p: any) => p._syncAction === 'CREATE');
    const toUpdate = valid.filter((p: any) => p._syncAction === 'UPDATE');

    let createdCount = 0;
    let updatedCount = 0;
    const errors: string[] = [];

    try {
      // Cria novas
      if (toCreate.length > 0) {
        try {
          await batchAddProposals(toCreate);
          createdCount = toCreate.length;
        } catch (err: any) {
          console.error('❌ Erro ao criar propostas:', err);
          errors.push(`Criar: ${err.message || err.details || JSON.stringify(err)}`);
        }
      }

      // Atualiza existentes
      for (const p of toUpdate) {
        try {
          const { _syncAction, ...cleanProposal } = p;
          await updateProposal(cleanProposal);
          updatedCount++;
        } catch (err: any) {
          console.error(`❌ Erro ao atualizar ${p.proposalNumber}:`, err);
          errors.push(`Atualizar ${p.proposalNumber}: ${err.message || err.details || 'erro'}`);
        }
      }
    } catch (err: any) {
      console.error('❌ Erro geral na sincronização:', err);
      errors.push(`Geral: ${err.message || 'erro desconhecido'}`);
    }

    setIsSyncModalOpen(false);
    setSyncStep('IDLE');
    setExtractedProposals([]);

    alert(
      `✅ ${createdCount} proposta(s) criada(s)\n` +
      `🔄 ${updatedCount} proposta(s) atualizada(s)\n` +
      (errors.length > 0 ? `\n⚠️ ${errors.length} erro(s):\n${errors.join('\n')}` : '')
    );
  };

  // ─────────────────────────────────────────────────────────────
  // FORMULÁRIO MANUAL
  // ─────────────────────────────────────────────────────────────
  const handleOpenModal = (p?: Proposal) => {
    if (!canEdit) return;
    if (p) {
      setEditingProposal(p);
      setFormData({ ...p });
    } else {
      setEditingProposal(null);
      setFormData({
        id: crypto.randomUUID(),
        status: ProposalStatus.RASCUNHO,
        municipalityId: user?.municipalityId || '',
        valorTotal: 0, valorConcedente: 0, contrapartida: 0,
        vinculoOrcamentario: 'NENHUM',
        esfera: 'Federal', sistema: 'INVESTSUS', tipo: 'Emenda',
        ministerioSecretaria: '', portaria: '', objeto: '',
        proposalNumber: '', programa: '', parlamentar: '', observacoes: '',
        dataCadastro: new Date().toISOString().split('T')[0],
        createdAt: new Date().toISOString(),
        responsavelUserId: user?.id || 'u1',
      });
    }
    setIsModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const finalData: Proposal = {
      ...(formData as Proposal),
      valorTotal: Number(formData.valorTotal) || 0,
      valorConcedente: Number(formData.valorConcedente) || 0,
      contrapartida: Number(formData.contrapartida) || 0,
    };
    editingProposal ? updateProposal(finalData) : addProposal(finalData);
    setIsModalOpen(false);
  };

  const handleDelete = (id: string) => {
    if (!isGlobal) { alert('Apenas administradores podem excluir registros.'); return; }
    if (window.confirm('Deseja excluir esta proposta permanentemente?'))
      deleteProposal(id);
  };

  const validCount = (extractedProposals as any[]).filter(p => p._syncAction !== 'ERROR').length;
  const errorCount = (extractedProposals as any[]).filter(p => p._syncAction === 'ERROR').length;

  // ─────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6">

      {/* ── Cabeçalho ─────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-black text-slate-800 tracking-tighter uppercase">
            Propostas
          </h1>
          <p className="text-slate-500 font-medium">
            Gestão e acompanhamento de propostas iniciadas e em trâmite.
          </p>
        </div>
        <div className="flex space-x-3">
          <button
            onClick={handleStartSync}
            disabled={isSyncing}
            className={`bg-emerald-600 text-white px-8 py-4 rounded-[1.5rem] font-black uppercase tracking-widest text-[10px] flex items-center gap-2 shadow-xl shadow-emerald-100 transition-all
              ${isSyncing ? 'opacity-60 cursor-not-allowed' : 'hover:bg-emerald-700 hover:-translate-y-0.5'}`}
          >
            <RefreshCw size={18} className={isSyncing ? 'animate-spin' : ''} />
            <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar Drive'}</span>
          </button>

          {canEdit && (
            <button
              onClick={() => handleOpenModal()}
              className="bg-indigo-600 text-white px-8 py-4 rounded-[1.5rem] font-black uppercase tracking-widest text-[10px] flex items-center gap-2 shadow-xl shadow-indigo-100 hover:bg-indigo-700 hover:-translate-y-0.5 transition-all"
            >
              <Plus size={18} />
              <span>Nova Proposta</span>
            </button>
          )}
        </div>
      </div>

      {/* ── Barra de ações em lote ────────────────────────── */}
      {selectedIds.size > 0 && isGlobal && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl px-6 py-4 flex items-center justify-between animate-in fade-in">
          <div className="flex items-center space-x-3">
            <CheckSquare size={20} className="text-rose-600" />
            <span className="font-black text-rose-700 text-sm uppercase">
              {selectedIds.size} proposta{selectedIds.size > 1 ? 's' : ''} selecionada{selectedIds.size > 1 ? 's' : ''}
            </span>
          </div>
          <div className="flex items-center space-x-3">
            <button
              onClick={() => setSelectedIds(new Set())}
              className="text-[10px] font-black uppercase text-slate-400 hover:text-slate-600 px-4 py-2 rounded-xl hover:bg-slate-100 transition-all">
              Cancelar seleção
            </button>
            <button
              onClick={handleDeleteSelected}
              className="bg-rose-600 text-white px-6 py-2 rounded-xl font-black text-[10px] uppercase flex items-center space-x-2 hover:bg-rose-700 transition-all shadow-lg shadow-rose-200">
              <Trash size={16} />
              <span>Excluir {selectedIds.size} selecionada{selectedIds.size > 1 ? 's' : ''}</span>
            </button>
          </div>
        </div>
      )}

      {/* ── Filtros ───────────────────────────────────────── */}
      <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-100 grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="relative md:col-span-2">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold" size={20} />
          <input
            type="text"
            placeholder="Buscar por número ou objeto..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-slate-50 border-none rounded-2xl font-bold text-slate-600 focus:ring-2 focus:ring-indigo-500 transition-all"
          />
        </div>
        {isGlobal && (
          <select
            value={munFilter}
            onChange={e => setMunFilter(e.target.value)}
            className="px-4 py-3 bg-slate-50 border-none rounded-2xl font-black text-slate-500 text-xs uppercase tracking-widest focus:ring-2 focus:ring-indigo-500 cursor-pointer"
          >
            <option value="ALL">Todas Prefeituras</option>
            {municipalities.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
        )}
        <select
          value={statusFilter}
          onChange={e => setStatusFilter(e.target.value)}
          className="px-4 py-3 bg-slate-50 border-none rounded-2xl font-black text-slate-500 text-xs uppercase tracking-widest focus:ring-2 focus:ring-indigo-500 cursor-pointer"
        >
          <option value="ALL">Todos Status</option>
          {Object.values(ProposalStatus).map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* ── Tabela ────────────────────────────────────────── */}
      <div className="bg-white rounded-[2rem] shadow-sm border border-slate-100 overflow-hidden">
        <table className="w-full text-left table-fixed">
          <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
            <tr>
              {/* Checkbox selecionar todos */}
              {isGlobal && (
                <th className="px-4 py-4 w-[4%]">
                  <button onClick={toggleSelectAll} className="text-slate-400 hover:text-indigo-600 transition-colors">
                    {allSelected
                      ? <CheckSquare size={18} className="text-indigo-600" />
                      : someSelected
                        ? <CheckSquare size={18} className="text-indigo-300" />
                        : <Square size={18} />
                    }
                  </button>
                </th>
              )}
              <th className={`px-6 py-4 ${isGlobal ? 'w-[28%]' : 'w-[32%]'}`}>Nº / Objeto</th>
              <th className="px-6 py-4 w-[15%]">Município</th>
              <th className="px-6 py-4 text-center w-[18%]">Tipo / Sistema</th>
              <th className="px-6 py-4 text-right w-[15%]">Valor Total</th>
              <th className="px-6 py-4 text-center w-[12%]">Status</th>
              <th className="px-6 py-4 text-right w-[10%]">Ações</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-50">
            {filteredProposals.length === 0 && (
              <tr>
                <td colSpan={isGlobal ? 6 : 5} className="px-6 py-12 text-center text-slate-400 font-medium">
                  Nenhuma proposta encontrada.
                </td>
              </tr>
            )}
            {filteredProposals.map(p => {
              const isSelected = selectedIds.has(p.id);
              return (
                <tr key={p.id}
                  className={`transition-colors even:bg-slate-50/50 ${isSelected ? 'bg-indigo-50' : 'hover:bg-slate-50'}`}>

                  {/* Checkbox individual */}
                  {isGlobal && (
                    <td className="px-4 py-4">
                      <button onClick={() => toggleSelect(p.id)} className="text-slate-300 hover:text-indigo-600 transition-colors">
                        {isSelected
                          ? <CheckSquare size={18} className="text-indigo-600" />
                          : <Square size={18} />
                        }
                      </button>
                    </td>
                  )}

                  <td className="px-6 py-4">
                    <p className="font-black text-indigo-600">{p.proposalNumber}</p>
                    <p className="text-sm font-medium line-clamp-1">{p.objeto}</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {p.origemRecurso === 'Drive Sync' && (
                        <span className="text-[9px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-black uppercase">
                          Drive Sync
                        </span>
                      )}
                      {p.vinculoOrcamentario !== 'NENHUM' && (
                        <span className={`text-[9px] px-1.5 py-0.5 rounded font-black uppercase ${p.vinculoOrcamentario === 'PAP'
                          ? 'bg-emerald-600 text-white' : 'bg-indigo-600 text-white'}`}>
                          Débito {p.vinculoOrcamentario}
                        </span>
                      )}
                      {p.portaria && (
                        <span className="text-[9px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-black uppercase">
                          📋 {p.portaria}
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-6 py-4">
                    <p className="text-xs font-black text-slate-700 uppercase">
                      {municipalities.find(m => m.id === p.municipalityId)?.nome || '—'}
                    </p>
                  </td>

                  <td className="px-6 py-4 text-center">
                    <span className="text-[10px] font-black uppercase text-indigo-500 block">{p.tipo}</span>
                    <span className="text-[10px] font-bold text-slate-400">{p.esfera} / {p.sistema}</span>
                  </td>
                  <td className="px-6 py-4 text-sm font-black text-right text-slate-900">
                    {formatBRL(p.valorTotal)}
                  </td>
                  <td className="px-6 py-4 text-center">
                    <div className="flex justify-center">
                      <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase whitespace-nowrap shadow-sm border
                        ${p.status === ProposalStatus.APROVADA ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                          p.status === ProposalStatus.REPROVADA || p.status === ProposalStatus.CANCELADA ? 'bg-rose-50 text-rose-700 border-rose-100' :
                            p.status === ProposalStatus.EM_ANALISE || p.status === ProposalStatus.DILIGENCIA ? 'bg-amber-50 text-amber-700 border-amber-100' :
                              'bg-slate-50 text-slate-600 border-slate-200'}`}>
                        {p.status}
                      </span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex justify-end space-x-1">
                      <Link to={`/proposals/${p.id}`} className="p-2 text-slate-400 hover:text-indigo-600"><Eye size={16} /></Link>
                      {canEdit && <button onClick={() => handleOpenModal(p)} className="p-2 text-slate-400 hover:text-amber-600"><Edit2 size={16} /></button>}
                      {isGlobal && <button onClick={() => handleDelete(p.id)} className="p-2 text-slate-400 hover:text-rose-600"><Trash2 size={16} /></button>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* Rodapé da tabela com contagem */}
        <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <p className="text-[10px] font-bold text-slate-400 uppercase">
            {filteredProposals.length} proposta{filteredProposals.length !== 1 ? 's' : ''} encontrada{filteredProposals.length !== 1 ? 's' : ''}
          </p>
          {selectedIds.size > 0 && (
            <p className="text-[10px] font-black text-indigo-600 uppercase">
              {selectedIds.size} selecionada{selectedIds.size > 1 ? 's' : ''}
            </p>
          )}
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════
          MODAL — SINCRONIZAÇÃO DRIVE
      ══════════════════════════════════════════════════════ */}
      {isSyncModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md">
          <div className="bg-white rounded-[2.5rem] w-full max-w-4xl shadow-2xl flex flex-col max-h-[90vh]">

            <div className="p-8 border-b flex justify-between items-center bg-slate-50 rounded-t-[2.5rem]">
              <div className="flex items-center space-x-4">
                <div className="bg-emerald-600 p-3 rounded-2xl text-white shadow-lg shadow-emerald-200">
                  <RefreshCw size={24} className={isSyncing ? 'animate-spin' : ''} />
                </div>
                <div>
                  <h2 className="text-xl font-black uppercase tracking-tight">Leitura Digital — Google Drive</h2>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mt-1">
                    Propostas INVESTSUS · Propostas Transfergov
                  </p>
                </div>
              </div>
              <button onClick={() => { setIsSyncModalOpen(false); setSyncStep('IDLE'); }}
                className="p-3 hover:bg-slate-200 rounded-full transition-all">
                <X size={24} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-10">

              {syncStep === 'READING' && (
                <div className="flex flex-col items-center justify-center h-64 space-y-6">
                  <Loader2 size={64} className="animate-spin text-emerald-600" />
                  <div className="text-center">
                    <p className="text-lg font-black uppercase text-slate-800">Acessando Google Drive...</p>
                    <p className="text-slate-400 text-sm mt-1">Localizando pastas e arquivos PDF.</p>
                  </div>
                </div>
              )}

              {syncStep === 'PARSING' && (
                <div className="flex flex-col items-center justify-center h-64 space-y-6">
                  <div className="relative">
                    <Database size={64} className="text-indigo-600 animate-pulse" />
                    <div className="absolute inset-0 flex items-center justify-center">
                      <Globe size={24} className="text-white" />
                    </div>
                  </div>
                  <div className="text-center w-full max-w-sm">
                    <p className="text-lg font-black uppercase text-slate-800">Analisando documentos...</p>
                    <p className="text-slate-400 text-sm mt-1 truncate max-w-xs mx-auto">
                      📄 {syncProgress.currentFile || 'Iniciando...'}
                    </p>
                    <div className="w-full bg-slate-200 rounded-full h-3 mt-4">
                      <div className="bg-emerald-500 h-3 rounded-full transition-all duration-500"
                        style={{ width: syncProgress.total > 0 ? `${(syncProgress.current / syncProgress.total) * 100}%` : '0%' }} />
                    </div>
                    <p className="text-xs font-bold text-slate-500 mt-2">
                      {syncProgress.current} de {syncProgress.total} arquivo(s)
                    </p>
                  </div>
                </div>
              )}

              {syncStep === 'REVIEW' && (
                <div className="space-y-6">

                  {/* Cards de resumo */}
                  <div className="grid grid-cols-4 gap-4">
                    <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-2xl text-center">
                      <p className="text-3xl font-black text-emerald-700">{syncStats.toCreate}</p>
                      <p className="text-[10px] font-black uppercase text-emerald-600 mt-1">➕ Novas</p>
                    </div>
                    <div className="bg-indigo-50 border border-indigo-100 p-4 rounded-2xl text-center">
                      <p className="text-3xl font-black text-indigo-700">{syncStats.toUpdate}</p>
                      <p className="text-[10px] font-black uppercase text-indigo-600 mt-1">🔄 Atualizar</p>
                    </div>
                    <div className={`border p-4 rounded-2xl text-center ${syncStats.errors > 0 ? 'bg-rose-50 border-rose-100' : 'bg-slate-50 border-slate-100'}`}>
                      <p className={`text-3xl font-black ${syncStats.errors > 0 ? 'text-rose-700' : 'text-slate-300'}`}>{syncStats.errors}</p>
                      <p className={`text-[10px] font-black uppercase mt-1 ${syncStats.errors > 0 ? 'text-rose-600' : 'text-slate-300'}`}>⚠️ Erros</p>
                    </div>
                    <div className="bg-slate-50 border border-slate-100 p-4 rounded-2xl text-center">
                      <p className="text-3xl font-black text-slate-700">{extractedProposals.length}</p>
                      <p className="text-[10px] font-black uppercase text-slate-500 mt-1">📄 Total</p>
                    </div>
                  </div>

                  {/* Lista */}
                  <div className="space-y-3">
                    {(extractedProposals as any[]).map((p, i) => {
                      const isError = p._syncAction === 'ERROR';
                      const isUpdate = p._syncAction === 'UPDATE';
                      return (
                        <div key={i}
                          className={`border p-5 rounded-2xl flex items-center justify-between gap-4 ${isError
                            ? 'bg-rose-50 border-rose-100'
                            : isUpdate
                              ? 'bg-indigo-50 border-indigo-100'
                              : 'bg-slate-50 border-slate-100'
                            }`}>
                          <div className="flex items-center space-x-4 min-w-0">
                            <div className={`p-3 rounded-xl border shrink-0 ${isError
                              ? 'bg-white border-rose-200 text-rose-500'
                              : isUpdate
                                ? 'bg-white border-indigo-200 text-indigo-600'
                                : 'bg-white border-slate-200 text-emerald-600'
                              }`}>
                              <FileText size={20} />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <p className={`font-black uppercase text-sm ${isError ? 'text-rose-600' : 'text-slate-800'}`}>
                                  {p.proposalNumber}
                                </p>
                                {/* Badge de ação */}
                                <span className={`text-[8px] font-black px-2 py-0.5 rounded-full uppercase ${isError
                                  ? 'bg-rose-200 text-rose-700'
                                  : isUpdate
                                    ? 'bg-indigo-200 text-indigo-700'
                                    : 'bg-emerald-200 text-emerald-700'
                                  }`}>
                                  {isError ? '⚠️ Erro' : isUpdate ? '🔄 Atualizar' : '➕ Novo'}
                                </span>
                                {!isError && p.vinculoOrcamentario !== 'NENHUM' && (
                                  <span className={`text-[7px] font-black px-1.5 py-0.5 rounded uppercase text-white ${p.vinculoOrcamentario === 'PAP' ? 'bg-emerald-600' : 'bg-indigo-600'}`}>
                                    Débito {p.vinculoOrcamentario}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">{p.objeto}</p>
                              <p className="text-[10px] font-bold text-indigo-600 mt-0.5">
                                {!p.municipalityId ? (
                                  <select
                                    className="text-[10px] font-bold text-rose-600 bg-rose-50 border-none rounded p-1 mt-1 outline-none"
                                    value={p.municipalityId}
                                    onChange={(e) => {
                                      const newId = e.target.value;
                                      setExtractedProposals(prev => {
                                        const copy = [...prev];
                                        copy[i] = { ...copy[i], municipalityId: newId };
                                        return copy;
                                      });
                                    }}
                                  >
                                    <option value="">⚠️ Selecione o Município...</option>
                                    {municipalities.map(m => (
                                      <option key={m.id} value={m.id}>{m.nome}</option>
                                    ))}
                                  </select>
                                ) : (
                                  municipalities.find((m: any) => m.id === p.municipalityId)?.nome || '⚠️ Município não identificado'
                                )}
                              </p>
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <p className="text-sm font-black text-slate-900">{formatBRL(p.valorTotal)}</p>
                            <span className="text-[9px] font-black text-emerald-500 uppercase border border-emerald-200 px-1.5 py-0.5 rounded bg-white mt-1 inline-block">
                              {p.sistema}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {syncStep === 'REVIEW' && (
              <div className="p-8 border-t bg-slate-50 rounded-b-[2.5rem] flex justify-end space-x-4">
                <button onClick={() => { setIsSyncModalOpen(false); setSyncStep('IDLE'); }}
                  className="px-8 py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest text-slate-400 hover:text-slate-600 transition-colors">
                  Cancelar
                </button>
                <button onClick={handleConfirmSync} disabled={validCount === 0}
                  className="bg-emerald-600 text-white px-10 py-4 rounded-2xl font-black uppercase tracking-widest flex items-center space-x-2 shadow-xl shadow-emerald-200 hover:bg-emerald-700 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
                  <Save size={20} />
                  <span>
                    {syncStats.toCreate > 0 && `➕ ${syncStats.toCreate} nova${syncStats.toCreate > 1 ? 's' : ''}`}
                    {syncStats.toCreate > 0 && syncStats.toUpdate > 0 && ' · '}
                    {syncStats.toUpdate > 0 && `🔄 ${syncStats.toUpdate} atualização${syncStats.toUpdate > 1 ? 'ões' : ''}`}
                  </span>
                </button>
              </div>
            )}
          </div>
        </div>
      )
      }

      {/* ══════════════════════════════════════════════════════
          MODAL — FORMULÁRIO MANUAL
      ══════════════════════════════════════════════════════ */}
      {
        isModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
            <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl flex flex-col max-h-[95vh]">

              <div className="p-6 border-b flex justify-between items-center bg-slate-50 rounded-t-3xl">
                <h2 className="text-xl font-black uppercase">
                  {editingProposal ? 'Editar Proposta' : 'Nova Proposta'}
                </h2>
                <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-full">
                  <X size={24} />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-8 overflow-y-auto space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Prefeitura</label>
                    <select disabled={!isGlobal} value={formData.municipalityId}
                      onChange={e => setFormData({ ...formData, municipalityId: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none">
                      {municipalities.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Esfera</label>
                    <select value={formData.esfera}
                      onChange={e => setFormData({ ...formData, esfera: e.target.value as InstrumentoEsfera })}
                      className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none font-bold">
                      <option value="Federal">Federal</option>
                      <option value="Estadual">Estadual</option>
                      <option value="Outros">Outros</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Sistema</label>
                    <select value={formData.sistema}
                      onChange={e => setFormData({ ...formData, sistema: e.target.value as InstrumentoSistema })}
                      className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none font-bold">
                      {SISTEMAS_VALIDOS.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>

                  <div className="md:col-span-3">
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Objeto da Proposta</label>
                    <input required value={formData.objeto || ''}
                      onChange={e => setFormData({ ...formData, objeto: e.target.value })}
                      placeholder="Digite o objeto detalhado..."
                      className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none font-medium" />
                    {formData.vinculoOrcamentario !== 'NENHUM' && (
                      <div className="mt-2 flex items-center space-x-2 text-emerald-600 bg-emerald-50 p-2 rounded-lg border border-emerald-100">
                        <CheckCircle size={14} />
                        <span className="text-[10px] font-black uppercase">
                          Reconhecido — Débito Automático {formData.vinculoOrcamentario}
                        </span>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-indigo-600 uppercase mb-2">Tipo</label>
                    <select value={formData.tipo}
                      onChange={e => setFormData({ ...formData, tipo: e.target.value as InstrumentoTipo })}
                      className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-indigo-100 font-bold">
                      {TIPOS_VALIDOS.map(t => <option key={t} value={t}>{t}</option>)}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Nº Proposta</label>
                    <input required value={formData.proposalNumber || ''}
                      onChange={e => setFormData({ ...formData, proposalNumber: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none font-bold" />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Ministério / Secretaria</label>
                    <input required value={formData.ministerioSecretaria || ''}
                      onChange={e => setFormData({ ...formData, ministerioSecretaria: e.target.value })}
                      className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none" />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Vínculo Orçamentário</label>
                    <select value={formData.vinculoOrcamentario}
                      onChange={e => setFormData({
                        ...formData,
                        vinculoOrcamentario: e.target.value as VinculoOrcamentario,
                        portaria: e.target.value === 'NENHUM' ? '' : formData.portaria,
                      })}
                      className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none font-black text-indigo-600">
                      <option value="NENHUM">Nenhum</option>
                      <option value="PAP">PAP — Atenção Primária</option>
                      <option value="MAC">MAC — Média e Alta Complexidade</option>
                    </select>
                  </div>

                  {formData.vinculoOrcamentario !== 'NENHUM' && (
                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-black text-amber-600 uppercase mb-2">
                        📋 Portaria de Custeio {formData.vinculoOrcamentario}
                      </label>
                      <input
                        value={formData.portaria || ''}
                        onChange={e => setFormData({ ...formData, portaria: e.target.value })}
                        placeholder={formData.vinculoOrcamentario === 'PAP'
                          ? 'Ex: Portaria GM/MS nº 3.493/2024'
                          : 'Ex: Portaria GM/MS nº 3.000/2024'}
                        className="w-full px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 font-bold text-amber-800 placeholder:text-amber-300 focus:outline-none focus:ring-2 focus:ring-amber-400"
                      />
                      <p className="text-[9px] text-amber-500 font-bold mt-1 uppercase">
                        Portaria da qual o recurso {formData.vinculoOrcamentario} será deduzido
                      </p>
                    </div>
                  )}

                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Valor Total (R$)</label>
                    <input type="number" step="0.01" min="0" value={formData.valorTotal || 0}
                      onChange={e => setFormData({ ...formData, valorTotal: Number(e.target.value) })}
                      className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none font-bold" />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Status</label>
                    <select value={formData.status}
                      onChange={e => setFormData({ ...formData, status: e.target.value as ProposalStatus })}
                      className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none">
                      {Object.values(ProposalStatus).map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                </div>

                {formData.vinculoOrcamentario !== 'NENHUM' && (
                  <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start space-x-3">
                    <AlertCircle className="text-amber-600 shrink-0 mt-0.5" size={18} />
                    <div>
                      <p className="text-[10px] text-amber-800 font-black uppercase">
                        Dedução de recurso {formData.vinculoOrcamentario}
                      </p>
                      <p className="text-[10px] text-amber-700 font-medium mt-0.5">
                        {formatBRL(formData.valorTotal)} serão debitados do teto {formData.vinculoOrcamentario}
                        {formData.portaria ? ` — ${formData.portaria}` : ' — (informe a Portaria acima)'}
                      </p>
                    </div>
                  </div>
                )}

                <div className="pt-6 border-t flex justify-end">
                  <button type="submit"
                    className="bg-indigo-600 text-white px-10 py-4 rounded-2xl font-black uppercase shadow-xl hover:bg-indigo-700 transition-all flex items-center gap-2">
                    <Save size={20} />
                    Salvar Proposta
                  </button>
                </div>
              </form>
            </div>
          </div>
        )
      }
    </div >
  );
};

export default Proposals;
