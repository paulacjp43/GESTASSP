// src/pages/Agreements.tsx

import React, { useState, useMemo, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search, Plus, Eye, Edit2, Trash2, X, Save,
  RefreshCw, Loader2, Database, CheckCircle,
  FileSpreadsheet, AlertCircle, CheckSquare, Square,
  ShieldAlert, Calendar
} from 'lucide-react';
import { useData } from '../DataContext';
import {
  AgreementStatus, Agreement, UserRole, VinculoOrcamentario,
  InstrumentoEsfera, InstrumentoSistema, InstrumentoTipo
} from '../types';
import { useAuth } from '../App';
import { parseAgreementsFromSheet, inferFromSheetName } from '../services/CSVParser';
import * as XLSX from 'xlsx';
import { listFiles, getFileContent, startGoogleAuth, disconnectGoogle } from '../services/DriveService';

// ─────────────────────────────────────────────────────────────
// TIPOS INTERNOS
// ─────────────────────────────────────────────────────────────

type SyncStep = 'IDLE' | 'READING' | 'PARSING' | 'REVIEW';

interface SyncResult {
  novos: Agreement[];
  duplicatas: { agreementNumber: string; municipioNome: string }[];
  atualizacoes: { agreement: Agreement; changes: string[] }[];
}

// ─────────────────────────────────────────────────────────────
// COMPONENTE
// ─────────────────────────────────────────────────────────────

const Agreements: React.FC = () => {
  const {
    agreements,
    municipalities,
    addAgreement,
    updateAgreement,
    deleteAgreement,
    batchAddAgreements,
    deleteAllAgreements,
  } = useData();
  const { user } = useAuth();
  const navigate = useNavigate();

  // ── Filtros ──────────────────────────────────────────────────
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [munFilter, setMunFilter] = useState<string>('ALL');
  const [tipoFilter, setTipoFilter] = useState<string>('ALL');
  const [esferaFilter, setEsferaFilter] = useState<string>('ALL');

  // ── Seleção múltipla ─────────────────────────────────────────
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  // ── Modais ───────────────────────────────────────────────────
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isSyncModalOpen, setIsSyncModalOpen] = useState(false);

  // ── Sync ─────────────────────────────────────────────────────
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStep, setSyncStep] = useState<SyncStep>('IDLE');
  const [syncProgress, setSyncProgress] = useState({ current: 0, total: 0, currentFile: '' });
  const [syncResult, setSyncResult] = useState<SyncResult>({
    novos: [], duplicatas: [], atualizacoes: []
  });

  // ── Formulário ───────────────────────────────────────────────
  const [editingAgreement, setEditingAgreement] = useState<Agreement | null>(null);
  const [isDuplicate, setIsDuplicate] = useState(false);
  const [formData, setFormData] = useState<Partial<Agreement>>({
    status: AgreementStatus.ASSINADO,
    municipalityId: user?.municipalityId || 'm1',
    valorTotal: 0,
    esfera: 'Federal',
    sistema: 'Transferegov',
    tipo: 'Emenda',
    vinculoOrcamentario: 'NENHUM',
  });

  // ── Permissões ───────────────────────────────────────────────
  const isAdmin = user?.role === UserRole.ASSESSORIA_ADMIN;
  const canEdit = isAdmin
    || user?.role === UserRole.SECRETARIO
    || user?.role === UserRole.TECNICO_PREFEITURA;

  // ── Formatador de moeda ──────────────────────────────────────
  const fmt = (v: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);

  // ─────────────────────────────────────────────────────────────
  // FILTRAGEM MEMOIZADA
  // ─────────────────────────────────────────────────────────────

  const filteredAgreements = useMemo(() =>
    agreements.filter(a => {
      const matchesMun = isAdmin
        ? (munFilter === 'ALL' || a.municipalityId === munFilter)
        : a.municipalityId === user?.municipalityId;

      const term = searchTerm.toLowerCase();
      const matchesSearch =
        (a.objeto?.toLowerCase().includes(term) ?? false) ||
        (a.agreementNumber?.toLowerCase().includes(term) ?? false) ||
        (a.contratoGigov?.toLowerCase().includes(term) ?? false);

      const matchesStatus = statusFilter === 'ALL' || a.status === statusFilter;
      const matchesTipo = tipoFilter === 'ALL' || a.tipo === tipoFilter;
      const matchesEsfera = esferaFilter === 'ALL' || a.esfera === esferaFilter;

      return matchesMun && matchesSearch && matchesStatus && matchesTipo && matchesEsfera;
    }),
    [agreements, munFilter, searchTerm, statusFilter, tipoFilter, esferaFilter, isAdmin, user]
  );

  // ─────────────────────────────────────────────────────────────
  // SELEÇÃO MÚLTIPLA
  // ─────────────────────────────────────────────────────────────

  const allVisibleSelected =
    filteredAgreements.length > 0 &&
    filteredAgreements.every(a => selectedIds.has(a.id));

  const toggleSelectAll = () => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        filteredAgreements.forEach(a => next.delete(a.id));
      } else {
        filteredAgreements.forEach(a => next.add(a.id));
      }
      return next;
    });
  };

  const toggleSelectOne = (id: string) => {
    setSelectedIds(prev => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const clearSelection = () => setSelectedIds(new Set());

  // ─────────────────────────────────────────────────────────────
  // EXCLUSÃO EM LOTE
  // ─────────────────────────────────────────────────────────────

  const handleDeleteSelected = () => {
    if (selectedIds.size === 0) return;
    if (!window.confirm(
      `Deseja excluir ${selectedIds.size} convênio(s) selecionado(s)?\nEsta ação não pode ser desfeita.`
    )) return;
    selectedIds.forEach(id => deleteAgreement(id));
    clearSelection();
  };

  // ─────────────────────────────────────────────────────────────
  // EXCLUIR TODOS  (somente ASSESSORIA_ADMIN)
  // ─────────────────────────────────────────────────────────────

  const handleDeleteAll = () => {
    if (!isAdmin) return;
    const ok = window.confirm(
      `⚠️ Deseja excluir TODOS os ${agreements.length} convênios?\nEsta ação não pode ser desfeita.`
    );
    if (!ok) return;
    const typed = window.prompt('Digite CONFIRMAR para prosseguir:');
    if (typed !== 'CONFIRMAR') {
      alert('Operação cancelada. Texto incorreto.');
      return;
    }
    deleteAllAgreements();
    clearSelection();
  };

  // ─────────────────────────────────────────────────────────────
  // EXCLUSÃO INDIVIDUAL
  // ─────────────────────────────────────────────────────────────

  const handleDelete = (id: string) => {
    if (!isAdmin) { alert('Apenas administradores podem excluir registros.'); return; }
    if (window.confirm('Deseja realmente excluir este convênio permanentemente?')) {
      deleteAgreement(id);
      if (selectedIds.has(id)) toggleSelectOne(id);
    }
  };

  // ─────────────────────────────────────────────────────────────
  // FORMULÁRIO — ABRIR / SALVAR  (com bloqueio de duplicata)
  // ─────────────────────────────────────────────────────────────

  const handleOpenModal = (a?: Agreement) => {
    if (!canEdit) return;
    setIsDuplicate(false);
    if (a) {
      setEditingAgreement(a);
      setFormData(a);
    } else {
      setEditingAgreement(null);
      setFormData({
        id: crypto.randomUUID(),
        status: AgreementStatus.ASSINADO,
        municipalityId: user?.municipalityId || 'm1',
        valorTotal: 0,
        esfera: 'Federal',
        sistema: 'Transferegov',
        tipo: 'Emenda',
        vinculoOrcamentario: 'NENHUM',
        portaria: '',
        vigenciaConvenio: '',
        createdAt: new Date().toISOString(),
      });
    }
    setIsModalOpen(true);
  };

  const checkDuplicate = useCallback(
    (num: string, munId: string, excludeId?: string) =>
      agreements.some(a =>
        a.agreementNumber.trim().toLowerCase() === num.trim().toLowerCase() &&
        a.municipalityId === munId &&
        a.id !== excludeId
      ),
    [agreements]
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setIsDuplicate(false);

    if (!editingAgreement) {
      if (checkDuplicate(formData.agreementNumber || '', formData.municipalityId || '')) {
        setIsDuplicate(true);
        return;
      }
      addAgreement(formData as Agreement);
    } else {
      updateAgreement(formData as Agreement);
    }
    setIsModalOpen(false);
  };

  // ─────────────────────────────────────────────────────────────
  // SYNC COM DRIVE  — lê planilha modelo Caixa/Transferegov
  // ─────────────────────────────────────────────────────────────

  /**
   * Monta o objeto Agreement a partir de um ParsedAgreement.
   * Alinhado com as colunas reais da planilha:
   *   Nº PROPOSTA | DATA ASSINATURA | Nº CONVÊNIO | Nº Contrato GIGOV |
   *   OBJETO | VIGÊNCIA DO CONVÊNIO | DATA SUSPENSIVA |
   *   DATA APROVAÇÃO DO PROJETO | SUDEMA | DATA PUBLICAÇÃO EDITAL |
   *   EMPRESA GANHADORA | VIGÊNCIA DO CONTRATO COM A EMPRESA | SITUAÇÃO
   */
  const buildAgreementFromParsed = (
    parsed: any,
    file: any,
    sheetName: string,
    defaultEsfera: InstrumentoEsfera,
    munId: string
  ): Agreement => {

    // ── Notas técnicas ricas ──────────────────────────────────
    const notes: string[] = [];
    if (parsed.situacao) notes.push(`📋 SITUAÇÃO:\n${parsed.situacao}`);
    if (parsed.sudema) notes.push(`🌿 SUDEMA: ${parsed.sudema}`);
    if (parsed.empresaGanhadora) notes.push(`🏗️ Empresa: ${parsed.empresaGanhadora}`);
    if (parsed.vigenciaContratoEmpresa) notes.push(`📅 Vigência Empresa: ${parsed.vigenciaContratoEmpresa}`);
    if (parsed.dataPublicacaoEdital) notes.push(`📰 Edital: ${parsed.dataPublicacaoEdital}`);
    if (parsed.diasVigencia) notes.push(`⏳ Venc. Vigência: ${parsed.diasVigencia} dias`);

    // ── Vigência do convênio como texto livre ─────────────────
    // Planilha armazena apenas a data de fim (ex: "1/4/2026")
    // Guardamos exatamente como está na planilha
    const vigenciaConvenio = parsed.vigenciaConvenio || null;

    return {
      id: crypto.randomUUID(),
      municipalityId: munId,

      // Nº PROPOSTA → identificador principal
      agreementNumber: parsed.agreementNumber || 'S/N',

      // Nº CONVÊNIO → campo auxiliar
      numeroConvenio: parsed.numeroConvenio || null,

      objeto: parsed.objeto || 'Objeto não identificado',
      ministerioSecretaria: parsed.ministerio || 'Não identificado',
      programa: parsed.sistema || sheetName,
      esfera: defaultEsfera,
      sistema: (parsed.sistema as InstrumentoSistema) || 'Transferegov',
      tipo: (parsed.tipo as InstrumentoTipo) || 'Programa',
      status: AgreementStatus.ASSINADO,

      // Planilha não contém valor — deixa 0 para preenchimento manual
      valorTotal: parsed.valorRepasse || 0,
      valorConcedente: parsed.valorRepasse || 0,
      contrapartida: 0,
      parlamentar: parsed.parlamentar || '',

      notasTecnicasASSP: notes.length
        ? notes.join('\n\n')
        : `Importado do Drive: ${file.name} (${sheetName})`,

      documentosUrl: `https://drive.google.com/file/d/${file.id}/view`,

      // ✅ Campo unificado de vigência (texto livre da planilha)
      vigenciaConvenio,

      responsavelUserId: user?.id || 'u1',
      createdAt: new Date().toISOString(),
      vinculoOrcamentario: 'NENHUM',
      origemRecurso: 'Drive Excel Sync',

      // Campos específicos desta planilha
      contratoGigov: parsed.opCaixa || null,
      dataClausulaSuspensiva: parsed.dataClausulaSuspensiva || null,
      dataAprovacaoProjetoSudema: parsed.dataAprovacaoProjetoSudema || null,
      dataPublicacaoEdital: parsed.dataPublicacaoEdital || null,
      empresaGanhadora: parsed.empresaGanhadora || null,
      vigenciaContratoEmpresa: parsed.vigenciaContratoEmpresa || null,
      situacao: parsed.situacao || null,
    };
  };

  /** Detecta diferenças entre o registro existente e o da planilha */
  const detectChanges = (existing: Agreement, incoming: Agreement): string[] => {
    const changes: string[] = [];

    if (existing.objeto !== incoming.objeto)
      changes.push(`Objeto alterado`);

    if ((existing.vigenciaConvenio ?? '') !== (incoming.vigenciaConvenio ?? '') && incoming.vigenciaConvenio)
      changes.push(`Vigência: "${existing.vigenciaConvenio || '—'}" → "${incoming.vigenciaConvenio}"`);

    if ((existing.situacao ?? '') !== (incoming.situacao ?? '') && incoming.situacao)
      changes.push(`Situação atualizada`);

    if ((existing.empresaGanhadora ?? '') !== (incoming.empresaGanhadora ?? '') && incoming.empresaGanhadora)
      changes.push(`Empresa: ${existing.empresaGanhadora || '—'} → ${incoming.empresaGanhadora}`);

    if ((existing.contratoGigov ?? '') !== (incoming.contratoGigov ?? '') && incoming.contratoGigov)
      changes.push(`GIGOV: ${existing.contratoGigov || '—'} → ${incoming.contratoGigov}`);

    if ((existing.vigenciaContratoEmpresa ?? '') !== (incoming.vigenciaContratoEmpresa ?? '') && incoming.vigenciaContratoEmpresa)
      changes.push(`Vigência Empresa: ${existing.vigenciaContratoEmpresa || '—'} → ${incoming.vigenciaContratoEmpresa}`);

    return changes;
  };

  const handleStartSync = async () => {
    setIsSyncModalOpen(true);
    setSyncStep('READING');
    setIsSyncing(true);
    setSyncResult({ novos: [], duplicatas: [], atualizacoes: [] });

    try {
      const folderId = '1GO9p_8QF3Ww0b3JFB-mCC4bOQQRprglg';
      let files: any[];

      try {
        files = await listFiles(folderId);
      } catch (authErr: any) {
        if (authErr.message === 'NEEDS_AUTH') { await startGoogleAuth(); return; }
        throw authErr;
      }

      const xlsxFiles = files.filter(f =>
        f.id && f.name &&
        (f.mimeType.includes('spreadsheet') || f.name.endsWith('.xlsx')) &&
        !f.name.startsWith('~$')
      );

      if (xlsxFiles.length === 0) {
        alert('Nenhum arquivo Excel encontrado na pasta do Drive.');
        setSyncStep('IDLE');
        setIsSyncModalOpen(false);
        return;
      }

      setSyncStep('PARSING');
      setSyncProgress({ current: 0, total: xlsxFiles.length, currentFile: '' });

      const novos: Agreement[] = [];
      const duplicatas: SyncResult['duplicatas'] = [];
      const atualizacoes: SyncResult['atualizacoes'] = [];

      for (const [idx, file] of xlsxFiles.entries()) {
        setSyncProgress({ current: idx + 1, total: xlsxFiles.length, currentFile: file.name });

        try {
          const arrayBuffer = await getFileContent(file.id, file.mimeType);
          const workbook = XLSX.read(arrayBuffer, { type: 'array' });

          for (const sheetName of workbook.SheetNames) {
            const worksheet = workbook.Sheets[sheetName];
            const parsedList = parseAgreementsFromSheet(worksheet, file.name, sheetName);
            if (!parsedList.length) continue;

            const { esfera: defaultEsfera } = inferFromSheetName(sheetName) as { esfera: InstrumentoEsfera };

            for (const parsed of parsedList) {
              // Tenta cruzar município pelo nome do arquivo
              const munId = municipalities.find(m =>
                parsed.municipioNome &&
                m.nome.toLowerCase().includes(parsed.municipioNome.toLowerCase())
              )?.id || 'm1';

              const incoming = buildAgreementFromParsed(parsed, file, sheetName, defaultEsfera, munId);

              // Verifica existência pelo Nº PROPOSTA + município
              const existing = agreements.find(a =>
                a.agreementNumber.trim().toLowerCase() ===
                incoming.agreementNumber.trim().toLowerCase() &&
                a.municipalityId === munId
              );

              if (existing) {
                const changes = detectChanges(existing, incoming);
                if (changes.length) {
                  atualizacoes.push({ agreement: { ...incoming, id: existing.id }, changes });
                } else {
                  duplicatas.push({
                    agreementNumber: incoming.agreementNumber,
                    municipioNome: municipalities.find(m => m.id === munId)?.nome || munId,
                  });
                }
              } else {
                novos.push(incoming);
              }
            }
          }
        } catch (fileErr) {
          console.error(`Erro em ${file.name}:`, fileErr);
        }
      }

      setSyncResult({ novos, duplicatas, atualizacoes });
      setSyncStep('REVIEW');

    } catch (error: any) {
      console.error('Sync failed:', error);
      alert(`Erro ao sincronizar: ${error?.message || JSON.stringify(error)}`);
      setSyncStep('IDLE');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleConfirmSync = async () => {
    const { novos, atualizacoes } = syncResult;
    const errors: string[] = [];

    try {
      if (novos.length) {
        try {
          await batchAddAgreements(novos);
        } catch (err: any) {
          console.error('❌ Erro ao criar convênios:', err);
          errors.push(`Criar: ${err.message || err.details || JSON.stringify(err)}`);
        }
      }

      for (const u of atualizacoes) {
        try {
          await updateAgreement(u.agreement);
        } catch (err: any) {
          console.error(`❌ Erro ao atualizar ${u.agreement.agreementNumber}:`, err);
          errors.push(`Atualizar ${u.agreement.agreementNumber}: ${err.message || 'erro'}`);
        }
      }
    } catch (err: any) {
      errors.push(`Geral: ${err.message || 'erro desconhecido'}`);
    }

    setIsSyncModalOpen(false);
    setSyncStep('IDLE');
    setSyncResult({ novos: [], duplicatas: [], atualizacoes: [] });
    alert(
      `✅ ${novos.length} importado(s) · 🔄 ${atualizacoes.length} atualizado(s)` +
      (errors.length > 0 ? `\n\n⚠️ ${errors.length} erro(s):\n${errors.join('\n')}` : '')
    );
  };

  // ─────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6 pb-32">

      {/* ══ HEADER ══════════════════════════════════════════════ */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div>
          <h1 className="text-3xl font-black text-slate-800 tracking-tighter uppercase">
            Convênios
          </h1>
          <p className="text-slate-500 font-medium">
            Gestão estratégica de instrumentos contratuais e parcerias.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          {isAdmin && agreements.length > 0 && (
            <button
              onClick={handleDeleteAll}
              className="bg-white text-rose-600 border border-rose-200 px-5 py-3 rounded-2xl font-bold flex items-center gap-2 hover:bg-rose-50 transition-all"
            >
              <ShieldAlert size={18} />
              <span>Excluir Todos</span>
            </button>
          )}

          <button
            onClick={async () => {
              if (window.confirm('Deseja desconectar sua conta Google? Isso forçará uma nova validação de permissões.')) {
                await disconnectGoogle();
                alert('Conexão removida. Clique em Sincronizar para reconectar com as novas permissões.');
              }
            }}
            className="bg-slate-200 text-slate-600 px-4 py-3 rounded-2xl font-bold hover:bg-slate-300 transition-all"
            title="Limpar tokens e forçar re-login"
          >
            Desconectar Google
          </button>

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
              <span>Novo Convênio</span>
            </button>
          )}
        </div>
      </div>

      {/* ══ FILTROS ═════════════════════════════════════════════ */}
      <div className="bg-white p-6 rounded-[2rem] shadow-sm border border-slate-100 grid grid-cols-1 md:grid-cols-5 gap-6">
        <div className="relative md:col-span-2">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold" size={20} />
          <input
            type="text"
            placeholder="Buscar por nº proposta, objeto ou GIGOV..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-12 pr-4 py-3 bg-slate-50 border-none rounded-2xl font-bold text-slate-600 focus:ring-2 focus:ring-indigo-500 transition-all"
          />
        </div>

        {isAdmin && (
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
          {Object.values(AgreementStatus).map(s => <option key={s} value={s}>{s}</option>)}
        </select>

        <select
          value={tipoFilter}
          onChange={e => setTipoFilter(e.target.value)}
          className="px-4 py-3 bg-slate-50 border-none rounded-2xl font-black text-slate-500 text-xs uppercase tracking-widest focus:ring-2 focus:ring-indigo-500 cursor-pointer"
        >
          <option value="ALL">Todos os Tipos</option>
          <option value="Emenda">Emenda</option>
          <option value="Emenda Impositiva">Emenda Impositiva</option>
          <option value="Emenda de Bancada">Emenda de Bancada</option>
          <option value="Programa">Programa</option>
          <option value="Outros">Outros</option>
        </select>
      </div>

      {/* ══ TABELA ══════════════════════════════════════════════ */}
      <div className="bg-white rounded-[2rem] shadow-sm border border-slate-100 overflow-hidden">
        <table className="w-full text-left table-fixed">
          <thead className="bg-slate-50 text-[10px] font-black text-slate-400 uppercase tracking-widest">
            <tr>
              <th className="px-4 py-4 w-10">
                <button
                  onClick={toggleSelectAll}
                  className="text-slate-400 hover:text-indigo-600 transition-colors"
                  title={allVisibleSelected ? 'Desmarcar todos' : 'Selecionar todos'}
                >
                  {allVisibleSelected
                    ? <CheckSquare size={18} className="text-indigo-600" />
                    : <Square size={18} />}
                </button>
              </th>
              <th className="px-4 py-4 w-[30%]">Nº Proposta / Objeto</th>
              <th className="px-4 py-4 w-[18%]">Município</th>
              <th className="px-4 py-4 w-[14%] text-center">Vigência</th>
              <th className="px-4 py-4 w-[12%] text-right">Valor Total</th>
              <th className="px-4 py-4 w-[16%] text-center">Tipo / Esfera</th>
              <th className="px-4 py-4 w-[10%] text-right">Ações</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-50">
            {filteredAgreements.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-6 py-16 text-center text-slate-400">
                  <FileSpreadsheet size={40} className="mx-auto mb-3 opacity-30" />
                  <p className="font-bold">Nenhum convênio encontrado</p>
                  <p className="text-sm">Ajuste os filtros ou importe via Drive.</p>
                </td>
              </tr>
            ) : (
              filteredAgreements.map(a => (
                <tr
                  key={a.id}
                  className={`transition-colors even:bg-slate-50/50 ${selectedIds.has(a.id) ? 'bg-indigo-50/50' : 'hover:bg-slate-50'}`}
                >
                  {/* Checkbox */}
                  <td className="px-4 py-4">
                    <button
                      onClick={() => toggleSelectOne(a.id)}
                      className="text-slate-400 hover:text-indigo-600 transition-colors"
                    >
                      {selectedIds.has(a.id)
                        ? <CheckSquare size={18} className="text-indigo-600" />
                        : <Square size={18} />}
                    </button>
                  </td>

                  {/* Nº / Objeto */}
                  <td className="px-4 py-4 min-w-0">
                    <p className="font-black text-indigo-600 text-sm truncate">{a.agreementNumber}</p>
                    {a.numeroConvenio && (
                      <p className="text-[10px] text-slate-400 font-bold truncate">Conv. {a.numeroConvenio}</p>
                    )}
                    <p className="text-sm font-medium line-clamp-1 mt-0.5">{a.objeto}</p>
                    <div className="flex flex-wrap gap-1 mt-1">
                      {a.origemRecurso === 'Drive Excel Sync' && (
                        <span className="text-[9px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded font-black uppercase">
                          Drive Sync
                        </span>
                      )}
                      {a.contratoGigov && (
                        <span className="text-[9px] bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-black uppercase truncate max-w-[120px]">
                          GIGOV: {a.contratoGigov}
                        </span>
                      )}
                      {a.empresaGanhadora && (
                        <span className="text-[9px] bg-slate-100 text-slate-600 px-1.5 py-0.5 rounded font-bold truncate max-w-[140px]">
                          🏗️ {a.empresaGanhadora}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Município */}
                  <td className="px-4 py-4">
                    <p className="text-xs font-black text-slate-700 uppercase">
                      {municipalities.find(m => m.id === a.municipalityId)?.nome || '—'}
                    </p>
                  </td>

                  {/* ✅ Vigência — truncada com tooltip */}
                  <td className="px-4 py-4 text-center">
                    {a.vigenciaConvenio ? (
                      <div
                        className="flex flex-col items-center gap-1"
                        title={a.vigenciaConvenio}
                      >
                        <Calendar size={12} className="text-slate-400 shrink-0" />
                        <span className="text-[10px] font-bold text-slate-600 line-clamp-2 leading-tight text-center w-full break-words">
                          {a.vigenciaConvenio}
                        </span>
                      </div>
                    ) : (
                      <span className="text-[10px] text-slate-300 font-bold">—</span>
                    )}
                  </td>

                  {/* Valor */}
                  <td className="px-4 py-4 text-sm font-black text-right text-slate-900 whitespace-nowrap">
                    {fmt(a.valorTotal)}
                  </td>

                  {/* Tipo / Esfera */}
                  <td className="px-4 py-4 text-center">
                    <span className="text-[10px] font-black uppercase text-indigo-500 block truncate">{a.tipo}</span>
                    <span className="text-[10px] font-bold text-slate-400 truncate">{a.esfera} · {a.sistema}</span>
                    <div className="mt-1 flex justify-center">
                      <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase whitespace-nowrap shadow-sm border
                        ${a.status === AgreementStatus.EM_EXECUCAO || a.status === AgreementStatus.ASSINADO ? 'bg-emerald-50 text-emerald-700 border-emerald-100' :
                          a.status === AgreementStatus.SUSPENSO ? 'bg-amber-50 text-amber-700 border-amber-100' :
                            a.status === AgreementStatus.CANCELADO ? 'bg-rose-50 text-rose-700 border-rose-100' :
                              'bg-slate-100 text-slate-500 border-slate-200'}`}>
                        {a.status}
                      </span>
                    </div>
                  </td>

                  {/* ✅ Ações — sempre visíveis */}
                  <td className="px-4 py-4">
                    <div className="flex justify-end items-center gap-1">
                      <Link
                        to={`/agreements/${a.id}`}
                        className="p-2 text-slate-400 hover:text-indigo-600 transition-colors"
                        title="Visualizar"
                      >
                        <Eye size={16} />
                      </Link>
                      {canEdit && (
                        <button
                          onClick={() => navigate(`/agreements/${a.id}?edit=true`)}
                          className="p-2 text-slate-400 hover:text-amber-600 transition-colors"
                          title="Editar"
                        >
                          <Edit2 size={16} />
                        </button>
                      )}
                      {isAdmin && (
                        <button
                          onClick={() => handleDelete(a.id)}
                          className="p-2 text-slate-400 hover:text-rose-600 transition-colors"
                          title="Excluir"
                        >
                          <Trash2 size={16} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* ══ BARRA FLUTUANTE ═════════════════════════════════════ */}
      {selectedIds.size > 0 && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-40
                        bg-slate-900 text-white px-6 py-4 rounded-2xl shadow-2xl
                        flex items-center gap-6">
          <span className="font-black text-sm">
            <span className="text-indigo-400">{selectedIds.size}</span> convênio(s) selecionado(s)
          </span>
          <button
            onClick={handleDeleteSelected}
            className="bg-rose-600 hover:bg-rose-700 px-5 py-2 rounded-xl
                       font-black text-xs uppercase flex items-center gap-2 transition-all"
          >
            <Trash2 size={15} />
            Excluir Selecionados
          </button>
          <button
            onClick={clearSelection}
            className="text-slate-400 hover:text-white text-xs font-bold uppercase transition-colors"
          >
            Cancelar
          </button>
        </div>
      )}

      {/* ══ MODAL SINCRONIZAÇÃO ═════════════════════════════════ */}
      {isSyncModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md">
          <div className="bg-white rounded-[2.5rem] w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">

            <div className="p-8 border-b flex justify-between items-center bg-slate-50">
              <div className="flex items-center space-x-4">
                <div className="bg-emerald-600 p-3 rounded-2xl text-white shadow-lg shadow-emerald-200">
                  <RefreshCw className={isSyncing ? 'animate-spin' : ''} size={24} />
                </div>
                <div>
                  <h2 className="text-xl font-black uppercase tracking-tight">Sincronização Drive</h2>
                  <p className="text-xs font-bold text-slate-400 uppercase tracking-widest mt-1">
                    Caixa / Transferegov — leitura das planilhas Excel
                  </p>
                </div>
              </div>
              <button onClick={() => setIsSyncModalOpen(false)} className="p-3 hover:bg-slate-200 rounded-full">
                <X size={24} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-10">

              {/* READING */}
              {syncStep === 'READING' && (
                <div className="flex flex-col items-center justify-center h-64 space-y-6">
                  <Loader2 size={64} className="animate-spin text-emerald-600" />
                  <div className="text-center">
                    <p className="text-lg font-black uppercase text-slate-800">Acessando Google Drive...</p>
                    <p className="text-slate-400 font-medium italic mt-1">Localizando arquivos Excel de Convênios.</p>
                  </div>
                </div>
              )}

              {/* PARSING */}
              {syncStep === 'PARSING' && (
                <div className="flex flex-col items-center justify-center h-64 space-y-6">
                  <Database size={64} className="text-indigo-600 animate-pulse" />
                  <div className="text-center w-full max-w-sm">
                    <p className="text-lg font-black uppercase text-slate-800">Lendo planilhas...</p>
                    <p className="text-slate-400 text-sm mt-1 truncate">📄 {syncProgress.currentFile || 'Iniciando...'}</p>
                    <div className="w-full bg-slate-200 rounded-full h-3 mt-4">
                      <div
                        className="bg-emerald-500 h-3 rounded-full transition-all duration-500"
                        style={{ width: syncProgress.total > 0 ? `${(syncProgress.current / syncProgress.total) * 100}%` : '0%' }}
                      />
                    </div>
                    <p className="text-xs font-bold text-slate-500 mt-2">
                      {syncProgress.current} de {syncProgress.total} arquivo(s)
                    </p>
                  </div>
                </div>
              )}

              {/* REVIEW */}
              {syncStep === 'REVIEW' && (
                <div className="space-y-8">

                  {/* Cards de resumo */}
                  <div className="grid grid-cols-3 gap-4">
                    <div className="bg-emerald-50 border border-emerald-100 p-4 rounded-2xl text-center">
                      <p className="text-2xl font-black text-emerald-700">{syncResult.novos.length}</p>
                      <p className="text-xs font-bold text-emerald-600 uppercase mt-1">Novos</p>
                    </div>
                    <div className="bg-indigo-50 border border-indigo-100 p-4 rounded-2xl text-center">
                      <p className="text-2xl font-black text-indigo-700">{syncResult.atualizacoes.length}</p>
                      <p className="text-xs font-bold text-indigo-600 uppercase mt-1">Atualizações</p>
                    </div>
                    <div className="bg-slate-50 border border-slate-200 p-4 rounded-2xl text-center">
                      <p className="text-2xl font-black text-slate-500">{syncResult.duplicatas.length}</p>
                      <p className="text-xs font-bold text-slate-400 uppercase mt-1">Duplicatas ignoradas</p>
                    </div>
                  </div>

                  {/* ✅ Novos */}
                  {syncResult.novos.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="text-xs font-black uppercase text-emerald-700 tracking-widest flex items-center gap-2">
                        <CheckCircle size={14} /> Novos para importar
                      </h4>
                      {syncResult.novos.map((a, i) => (
                        <div key={i} className="bg-slate-50 border border-slate-100 p-4 rounded-2xl flex items-start justify-between gap-4">
                          <div className="flex items-start gap-3">
                            <FileSpreadsheet size={18} className="text-emerald-600 shrink-0 mt-1" />
                            <div>
                              <p className="font-black text-slate-800 text-sm">{a.agreementNumber}</p>
                              {a.numeroConvenio && (
                                <p className="text-[10px] text-slate-400 font-bold">Conv. {a.numeroConvenio}</p>
                              )}
                              <p className="text-xs text-slate-500 line-clamp-2 mt-0.5">{a.objeto}</p>
                              <p className="text-[10px] font-bold text-indigo-600 mt-1">
                                {municipalities.find(m => m.id === a.municipalityId)?.nome}
                              </p>
                              {a.vigenciaConvenio && (
                                <p className="text-[10px] text-emerald-600 font-bold mt-0.5">
                                  📅 Vigência: {a.vigenciaConvenio}
                                </p>
                              )}
                              {a.contratoGigov && (
                                <p className="text-[10px] text-amber-600 font-bold mt-0.5">
                                  GIGOV: {a.contratoGigov}
                                </p>
                              )}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-[9px] font-black text-slate-400 uppercase border border-slate-200 px-1.5 py-0.5 rounded bg-white">
                              {a.sistema}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* 🔄 Atualizações */}
                  {syncResult.atualizacoes.length > 0 && (
                    <div className="space-y-3">
                      <h4 className="text-xs font-black uppercase text-indigo-700 tracking-widest flex items-center gap-2">
                        <RefreshCw size={14} /> Atualizações detectadas
                      </h4>
                      {syncResult.atualizacoes.map((u, i) => (
                        <div key={i} className="bg-indigo-50 border border-indigo-100 p-4 rounded-2xl">
                          <div className="flex items-center justify-between mb-2">
                            <div>
                              <p className="font-black text-slate-800 text-sm">{u.agreement.agreementNumber}</p>
                              <p className="text-[10px] font-bold text-indigo-600">
                                {municipalities.find(m => m.id === u.agreement.municipalityId)?.nome}
                              </p>
                            </div>
                            <span className="text-[9px] bg-indigo-600 text-white px-2 py-1 rounded font-black uppercase">
                              {u.changes.length} alteração(ões)
                            </span>
                          </div>
                          {u.changes.map((c, j) => (
                            <p key={j} className="text-[10px] text-indigo-700 bg-white px-2 py-1 rounded font-medium mt-1">
                              🔄 {c}
                            </p>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* ⚠️ Duplicatas */}
                  {syncResult.duplicatas.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="text-xs font-black uppercase text-slate-400 tracking-widest flex items-center gap-2">
                        <AlertCircle size={14} /> Duplicatas ignoradas
                      </h4>
                      <div className="bg-slate-50 border border-slate-100 rounded-2xl divide-y divide-slate-100">
                        {syncResult.duplicatas.map((d, i) => (
                          <div key={i} className="px-4 py-2 flex justify-between text-xs">
                            <span className="font-bold text-slate-600">{d.agreementNumber}</span>
                            <span className="text-slate-400">{d.municipioNome}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Tudo atualizado */}
                  {!syncResult.novos.length && !syncResult.atualizacoes.length && (
                    <div className="flex flex-col items-center justify-center py-12 text-slate-400">
                      <CheckCircle size={48} className="text-emerald-400 mb-4" />
                      <p className="font-black text-slate-600">Tudo atualizado!</p>
                      <p className="text-sm">Nenhum convênio novo ou alterado encontrado.</p>
                    </div>
                  )}
                </div>
              )}
            </div>

            {syncStep === 'REVIEW' && (
              <div className="p-8 border-t bg-slate-50 flex justify-end space-x-4">
                <button
                  onClick={() => { setIsSyncModalOpen(false); setSyncStep('IDLE'); }}
                  className="px-8 py-4 rounded-2xl font-black uppercase text-[10px] tracking-widest text-slate-400 hover:text-slate-600"
                >
                  Cancelar
                </button>
                {(syncResult.novos.length > 0 || syncResult.atualizacoes.length > 0) && (
                  <button
                    onClick={handleConfirmSync}
                    className="bg-emerald-600 text-white px-10 py-4 rounded-2xl font-black uppercase tracking-widest flex items-center gap-2 shadow-xl shadow-emerald-200 hover:bg-emerald-700 transition-all"
                  >
                    <Save size={20} />
                    <span>Confirmar ({syncResult.novos.length + syncResult.atualizacoes.length})</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══ MODAL FORMULÁRIO ════════════════════════════════════ */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm">
          <div className="bg-white rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden flex flex-col max-h-[95vh]">
            <div className="p-6 border-b flex justify-between items-center bg-slate-50">
              <h2 className="text-xl font-black uppercase">
                {editingAgreement ? 'Editar Convênio' : 'Novo Convênio'}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="p-2 hover:bg-slate-100 rounded-full">
                <X size={24} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-8 overflow-y-auto space-y-6">

              {/* Alerta duplicata */}
              {isDuplicate && (
                <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 text-rose-700 px-4 py-3 rounded-xl text-sm font-bold">
                  <AlertCircle size={16} className="shrink-0" />
                  <span>
                    Convênio <strong>{formData.agreementNumber}</strong> já está cadastrado
                    para este município.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

                {/* Notas Técnicas / Situação */}
                <div className="md:col-span-3">
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">
                    Situação / Notas Técnicas
                  </label>
                  <textarea
                    rows={4}
                    value={formData.notasTecnicasASSP || ''}
                    onChange={e => setFormData({ ...formData, notasTecnicasASSP: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-amber-50 border border-amber-100 font-medium text-slate-700 resize-none"
                    placeholder="Descreva a situação atual do convênio..."
                  />
                </div>

                {/* Prefeitura */}
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Prefeitura</label>
                  <select
                    disabled={!isAdmin}
                    value={formData.municipalityId}
                    onChange={e => { setFormData({ ...formData, municipalityId: e.target.value }); setIsDuplicate(false); }}
                    className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none"
                  >
                    {municipalities.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
                  </select>
                </div>

                {/* Esfera */}
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Esfera</label>
                  <select
                    value={formData.esfera}
                    onChange={e => setFormData({ ...formData, esfera: e.target.value as InstrumentoEsfera })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none font-bold"
                  >
                    <option value="Federal">Federal</option>
                    <option value="Estadual">Estadual</option>
                    <option value="Outros">Outros</option>
                  </select>
                </div>

                {/* Sistema */}
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Sistema</label>
                  <select
                    value={formData.sistema}
                    onChange={e => setFormData({ ...formData, sistema: e.target.value as InstrumentoSistema })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none font-bold"
                  >
                    <option value="Transferegov">Transferegov</option>
                    <option value="INVESTSUS">INVESTSUS</option>
                    <option value="SISMOB">SISMOB</option>
                    <option value="SIMEC">SIMEC</option>
                    <option value="Outros">Outros</option>
                  </select>
                </div>

                {/* Tipo */}
                <div>
                  <label className="block text-[10px] font-black text-indigo-600 uppercase mb-2">Tipo de Instrumento</label>
                  <select
                    value={formData.tipo}
                    onChange={e => setFormData({ ...formData, tipo: e.target.value as InstrumentoTipo })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-indigo-100 font-bold"
                  >
                    <option value="Emenda">Emenda</option>
                    <option value="Emenda Impositiva">Emenda Impositiva</option>
                    <option value="Emenda de Bancada">Emenda de Bancada</option>
                    <option value="Programa">Programa</option>
                    <option value="Outros">Outros</option>
                  </select>
                </div>

                {/* Nº Proposta */}
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Nº Proposta</label>
                  <input
                    required
                    placeholder="Ex: 031582/2021"
                    value={formData.agreementNumber || ''}
                    onChange={e => { setFormData({ ...formData, agreementNumber: e.target.value }); setIsDuplicate(false); }}
                    className={`w-full px-4 py-3 rounded-xl border-none font-bold
                      ${isDuplicate ? 'bg-rose-50 ring-2 ring-rose-300' : 'bg-slate-100'}`}
                  />
                </div>

                {/* Nº Convênio */}
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Nº Convênio</label>
                  <input
                    placeholder="Ex: 914761"
                    value={(formData as any).numeroConvenio || ''}
                    onChange={e => setFormData({ ...formData, numeroConvenio: e.target.value } as any)}
                    className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none font-bold"
                  />
                </div>

                {/* GIGOV */}
                <div>
                  <label className="block text-[10px] font-black text-amber-600 uppercase mb-2">Contrato GIGOV</label>
                  <input
                    placeholder="Ex: 1077091-96"
                    value={formData.contratoGigov || ''}
                    onChange={e => setFormData({ ...formData, contratoGigov: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-amber-100"
                  />
                </div>

                {/* Ministério */}
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Ministério / Secretaria</label>
                  <input
                    value={formData.ministerioSecretaria || ''}
                    onChange={e => setFormData({ ...formData, ministerioSecretaria: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none"
                  />
                </div>

                {/* ✅ Vigência do Convênio — campo texto livre */}
                <div className="md:col-span-2">
                  <label className="block text-[10px] font-black text-emerald-600 uppercase mb-2">
                    Vigência do Convênio
                  </label>
                  <input
                    type="text"
                    placeholder="Ex: 01/04/2026 ou Janeiro/2025 a Dezembro/2026"
                    value={(formData as any).vigenciaConvenio || ''}
                    onChange={e => setFormData({ ...formData, vigenciaConvenio: e.target.value } as any)}
                    className="w-full px-4 py-3 rounded-xl bg-emerald-50 border border-emerald-100 font-medium"
                  />
                </div>

                {/* Data Suspensiva */}
                <div>
                  <label className="block text-[10px] font-black text-rose-600 uppercase mb-2">Data Suspensiva</label>
                  <input
                    type="date"
                    value={formData.dataClausulaSuspensiva || ''}
                    onChange={e => setFormData({ ...formData, dataClausulaSuspensiva: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-rose-100"
                  />
                </div>

                {/* Valor Total */}
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Valor Total (R$)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.valorTotal || 0}
                    onChange={e => setFormData({ ...formData, valorTotal: Number(e.target.value) })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none font-bold"
                  />
                </div>

                {/* Empresa Ganhadora */}
                <div className="md:col-span-2">
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Empresa Ganhadora</label>
                  <input
                    value={formData.empresaGanhadora || ''}
                    onChange={e => setFormData({ ...formData, empresaGanhadora: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none"
                  />
                </div>

                {/* Vigência Contrato Empresa */}
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Vigência Contrato Empresa</label>
                  <input
                    type="text"
                    placeholder="Ex: 23/12/2025"
                    value={formData.vigenciaContratoEmpresa || ''}
                    onChange={e => setFormData({ ...formData, vigenciaContratoEmpresa: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none"
                  />
                </div>

                {/* Objeto */}
                <div className="md:col-span-3">
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Objeto do Convênio</label>
                  <input
                    required
                    value={formData.objeto || ''}
                    onChange={e => setFormData({ ...formData, objeto: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none"
                  />
                </div>

                {/* Vínculo Orçamentário */}
                <div>
                  <label className="block text-[10px] font-black text-slate-400 uppercase mb-2">Vínculo Orçamentário</label>
                  <select
                    value={formData.vinculoOrcamentario}
                    onChange={e => setFormData({
                      ...formData,
                      vinculoOrcamentario: e.target.value as VinculoOrcamentario,
                      portaria: e.target.value === 'NENHUM' ? '' : formData.portaria,
                    })}
                    className="w-full px-4 py-3 rounded-xl bg-slate-100 border-none font-black text-indigo-600"
                  >
                    <option value="NENHUM">Nenhum</option>
                    <option value="PAP">PAP — Atenção Primária</option>
                    <option value="MAC">MAC — Média e Alta Complexidade</option>
                  </select>
                </div>

                {/* Portaria */}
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
                  </div>
                )}
              </div>

              <div className="pt-6 border-t flex justify-end">
                <button
                  type="submit"
                  className="bg-indigo-600 text-white px-10 py-4 rounded-2xl font-black uppercase shadow-xl hover:bg-indigo-700 transition-all"
                >
                  <Save size={20} className="inline mr-2" />
                  Salvar Convênio
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Agreements;
