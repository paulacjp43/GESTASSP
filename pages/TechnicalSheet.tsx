import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft, FileText, Mail, Link as LinkIcon,
  Clock, AlertCircle, Edit2, FileDown, Printer, Loader2
} from 'lucide-react';
import { useData } from '../DataContext';
import { MOCK_DOCS } from '../mockData';

const ASSP_LOGO = "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjEwMCIgdmlld0JveD0iMCAwIDIwMCAxMDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPHRleHQgeD0iNTAlIiB5PSI0MCUiIGRvbWluYW50LWJhc2VsaW5lPSJtaWRkbGUiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZvbnQtZmFtaWx5PSJTZXJpZiwgR2VvcmdpYSwgUGFsYXRpbm8iIGZvbnQtd2VpZ2h0PSI5MDAiIGZvbnQtc2l6ZT0iNjAiIGZpbGw9IiMxZTI5M2IiPkFTU1A8L3RleHQ+CiAgPGxpbmUgeDE9IjIwIiB5MT0iNjUiIHgyPSIxODAiIHkyPSI2NSIgc3Ryb2tlPSIjMWU0MGFmIiBzdHJva2Utd2lkdGg9IjQiLz4KICA8dGV4dCB4PSI1MCUiIHk9Ijg1JSIgZG9taW5hbnQtYmFzZWxpbmU9Im1pZGRsZSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZm9udC1mYW1pbHk9IidJbnRlcicsIHNhbnMtc2VyaWYiIGZvbnQtd2VpZ2h0PSJib2xkIiBmb250LXNpemU9IjgiIGZpbGw9IiMxZTI5M2IiIGxldHRlci1zcGFjaW5nPSIxIj5BU1NFU1NPUklBIEUgUExBTkVKQU1FTlRPPC90ZXh0Pgo8L3N2Zz4=";

type Tab = 'GENERAL' | 'NOTES' | 'DOCUMENTS' | 'GMAIL' | 'ALERTS';

const TechnicalSheet: React.FC<{ type: 'PROPOSAL' | 'AGREEMENT' }> = ({ type }) => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { proposals, agreements, municipalities, updateProposal, updateAgreement } = useData();
  const [activeTab, setActiveTab] = useState<Tab>('GENERAL');
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState<any>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  const data = type === 'PROPOSAL'
    ? proposals.find(p => p.id === id)
    : agreements.find(a => a.id === id);

  React.useEffect(() => {
    if (data) setFormData(data);
  }, [data]);

  if (!data || !formData) return (
    <div className="p-8 text-center font-bold text-slate-500">Registro não localizado.</div>
  );

  const municipality = municipalities.find(m => m.id === formData.municipalityId);
  const instrumentNumber = 'proposalNumber' in formData
    ? formData.proposalNumber
    : formData.agreementNumber;

  // ── Formatadores ─────────────────────────────────────────────

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  /**
   * Garante exibição de vigência no padrão dd/mm/aaaa.
   * Corrige dados antigos salvos em formato americano (MM/DD/YYYY).
   */
  const formatVigencia = (value: string | null | undefined): string => {
    if (!value || value === '-') return '-';
    const str = String(value).trim();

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

    // Texto livre → retorna como está
    return str;
  };

  /**
   * Converte dataClausulaSuspensiva (ISO aaaa-mm-dd ou texto) para Date
   * com horário fixo T12:00:00 para evitar bug de fuso horário.
   */
  const parseSuspensivaDate = (value: string): Date => {
    const str = String(value).trim();
    // ISO aaaa-mm-dd
    if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return new Date(`${str}T12:00:00`);
    // dd/mm/aaaa → converte para ISO
    const brMatch = str.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
    if (brMatch) {
      const [, d, m, y] = brMatch;
      return new Date(`${y}-${m}-${d}T12:00:00`);
    }
    return new Date(str);
  };

  // ── Handlers ─────────────────────────────────────────────────

  const handleSave = async () => {
    try {
      if (type === 'PROPOSAL') await updateProposal(formData);
      else await updateAgreement(formData);
      setIsEditing(false);
      alert('Alterações salvas com sucesso!');
    } catch (error) {
      console.error(error);
      alert('Erro ao salvar.');
    }
  };

  const handlePrintPDF = async () => {
    const element = document.getElementById('sheet-to-print');
    if (!element) {
      alert("Erro: Conteúdo para impressão não localizado.");
      return;
    }

    setIsGenerating(true);

    const opt = {
      margin: [5, 5, 3, 3],
      filename: `Ficha_Tecnica_${type}_${instrumentNumber}_${new Date().toISOString().slice(0, 10)}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        logging: false,
        letterRendering: true,
        windowWidth: 1122,
        width: 1122,
        scrollX: 0,
        scrollY: 0,
        x: 0,
        y: 0
      },
      jsPDF: { unit: 'mm', format: 'a4', orientation: 'landscape' }
    };

    try {
      // @ts-ignore
      if (typeof html2pdf === 'undefined') {
        throw new Error("Biblioteca de PDF não carregada.");
      }
      // @ts-ignore
      await html2pdf().set(opt).from(element).save();
    } catch (error) {
      console.error("Erro ao gerar PDF:", error);
      alert("Houve um problema com o download automático. Tentaremos abrir a janela de impressão.");
      window.print();
    } finally {
      setIsGenerating(false);
    }
  };

  const handleChange = (field: string, value: any) => {
    setFormData((prev: any) => ({ ...prev, [field]: value }));
  };

  // ─────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────

  return (
    <div className="space-y-6">

      {/* ── Navegação ─────────────────────────────────────────── */}
      <div className="flex flex-col md:flex-row items-center justify-between no-print gap-4">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center space-x-2 text-slate-500 hover:text-slate-800 font-bold"
        >
          <ArrowLeft size={20} />
          <span>Voltar para Listagem</span>
        </button>

        <div className="flex items-center space-x-4">
          {isEditing ? (
            <div className="flex items-center space-x-2">
              <button
                onClick={() => { setIsEditing(false); setFormData(data); }}
                className="px-4 py-2 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition-all uppercase text-[10px] tracking-widest"
              >
                Cancelar
              </button>
              <button
                onClick={handleSave}
                className="px-8 py-3 rounded-2xl font-black bg-emerald-600 text-white shadow-xl shadow-emerald-100 hover:bg-emerald-700 hover:-translate-y-0.5 transition-all uppercase text-[10px] tracking-widest"
              >
                Salvar Alterações
              </button>
            </div>
          ) : (
            <div className="flex items-center space-x-3">
              <button
                onClick={handlePrintPDF}
                disabled={isGenerating}
                className="px-8 py-3 rounded-2xl font-black bg-white text-slate-700 border border-slate-200 shadow-sm hover:bg-slate-50 hover:-translate-y-0.5 transition-all flex items-center gap-2 uppercase text-[10px] tracking-widest disabled:opacity-50"
              >
                {isGenerating ? <Loader2 size={16} className="animate-spin text-indigo-600" /> : <Printer size={16} className="text-indigo-600" />}
                <span>{isGenerating ? 'Gerando...' : 'Imprimir Ficha'}</span>
              </button>
              <button
                onClick={() => setIsEditing(true)}
                className="px-8 py-3 rounded-2xl font-black bg-indigo-600 text-white shadow-xl shadow-indigo-100 hover:bg-indigo-700 hover:-translate-y-0.5 transition-all flex items-center gap-2 uppercase text-[10px] tracking-widest"
              >
                <Edit2 size={16} />
                <span>Editar Dados</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* ── Tabs ──────────────────────────────────────────────── */}
      <div className="flex bg-white p-1 rounded-xl shadow-sm border border-slate-200 w-fit mx-auto md:mx-0">
        {(['GENERAL', 'NOTES', 'DOCUMENTS', 'GMAIL', 'ALERTS'] as Tab[]).map(t => (
          <button
            key={t}
            onClick={() => setActiveTab(t)}
            className={`px-4 py-2 rounded-lg text-[10px] font-black uppercase transition-all
              ${activeTab === t ? 'bg-indigo-600 text-white shadow-lg' : 'text-slate-400 hover:bg-slate-50'}`}
          >
            {t === 'GENERAL' ? 'Ficha Técnica'
              : t === 'NOTES' ? 'Situação / Notas'
                : t}
          </button>
        ))}
      </div>

      {/* ══════════════════════════════════════════════════════════
          TAB: FICHA TÉCNICA
      ══════════════════════════════════════════════════════════ */}
      {activeTab === 'GENERAL' && (
        <div className="bg-white p-8 md:p-12 rounded-[2.5rem] border border-slate-200 space-y-8 pdf-content text-slate-900 shadow-sm">

          {/* Header */}
          <div className="flex items-center justify-between border-b-4 border-slate-900 pb-6">
            <div className="flex items-center space-x-6">
              <img src={ASSP_LOGO} alt="ASSP Logo" className="h-16 w-auto" />
              <div>
                <h1 className="text-xl font-black uppercase tracking-tighter">
                  Ficha Técnica do Instrumento
                </h1>
                <p className="text-indigo-600 font-extrabold tracking-widest uppercase text-[9px]">
                  ASSP Assessoria & Planejamento
                </p>
              </div>
            </div>
            <div className="text-right">
              {isEditing ? (
                <select
                  value={formData.status}
                  onChange={e => handleChange('status', e.target.value)}
                  className="px-3 py-1 bg-slate-100 rounded-lg text-xs font-black uppercase border-none"
                >
                  <option value="ASSINADO">ASSINADO</option>
                  <option value="EM_EXECUCAO">EM EXECUÇÃO</option>
                  <option value="SUSPENSO">SUSPENSO</option>
                  <option value="PRESTACAO_CONTAS">PRESTAÇÃO CONTAS</option>
                  <option value="ENCERRADO">ENCERRADO</option>
                  <option value="CANCELADO">CANCELADO</option>
                </select>
              ) : (
                <div className="px-3 py-1 bg-slate-900 text-white rounded-lg text-[10px] font-black uppercase">
                  {formData.status}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">

            {/* ── Coluna Esquerda ──────────────────────────────── */}
            <div className="space-y-6">
              <section>
                <h3 className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-3 border-b pb-1">
                  Identificação
                </h3>
                <div className="space-y-3">

                  {/* Município */}
                  <div>
                    <label className="block text-[7px] text-slate-400 font-black uppercase">Município</label>
                    <p className="text-sm font-black">{municipality?.nome}</p>
                  </div>

                  {/* Nº Instrumento */}
                  <div>
                    <label className="block text-[7px] text-slate-400 font-black uppercase">Nº Instrumento</label>
                    {isEditing ? (
                      <input
                        className="w-full font-black text-indigo-600 bg-slate-50 border-b border-indigo-200 focus:outline-none"
                        value={instrumentNumber}
                        onChange={e => handleChange(
                          type === 'PROPOSAL' ? 'proposalNumber' : 'agreementNumber',
                          e.target.value
                        )}
                      />
                    ) : (
                      <p className="text-sm font-black text-indigo-600">{instrumentNumber}</p>
                    )}
                  </div>

                  {/* Nº Contrato GIGOV */}
                  <div>
                    <label className="block text-[7px] text-amber-600 font-black uppercase">
                      Nº Contrato GIGOV
                    </label>
                    {isEditing ? (
                      <input
                        className="w-full font-black text-amber-700 bg-amber-50 border-b border-amber-200 focus:outline-none"
                        value={formData.contratoGigov || ''}
                        onChange={e => handleChange('contratoGigov', e.target.value)}
                      />
                    ) : (
                      <p className="text-sm font-black text-amber-700">
                        {formData.contratoGigov || '-'}
                      </p>
                    )}
                  </div>

                  {/* Campos exclusivos de AGREEMENT */}
                  {type === 'AGREEMENT' && (
                    <>
                      {/* Fim Cláusula Suspensiva */}
                      <div>
                        <label className="block text-[7px] text-rose-600 font-black uppercase">
                          Fim Cláusula Suspensiva
                        </label>
                        {isEditing ? (
                          <input
                            type="date"
                            className="w-full font-black text-rose-700 bg-rose-50 border-b border-rose-200 focus:outline-none"
                            value={formData.dataClausulaSuspensiva || ''}
                            onChange={e => handleChange('dataClausulaSuspensiva', e.target.value)}
                          />
                        ) : (
                          <p className="text-sm font-black text-rose-700">
                            {formData.dataClausulaSuspensiva
                              ? parseSuspensivaDate(formData.dataClausulaSuspensiva)
                                .toLocaleDateString('pt-BR')
                              : '-'}
                          </p>
                        )}
                      </div>

                      {/* ✅ Vigência do Convênio — exibida em dd/mm/aaaa */}
                      <div>
                        <label className="block text-[7px] text-slate-400 font-black uppercase">
                          Vigência do Convênio
                        </label>
                        {isEditing ? (
                          <input
                            type="text"
                            placeholder="Ex: 01/04/2026"
                            className="w-full font-black text-emerald-700 bg-emerald-50 border-b border-emerald-200 focus:outline-none text-sm"
                            value={formData.vigenciaConvenio || ''}
                            onChange={e => handleChange('vigenciaConvenio', e.target.value)}
                          />
                        ) : (
                          <p className="text-2xl font-black text-emerald-600">
                            {formatVigencia(formData.vigenciaConvenio)} {/* ✅ */}
                          </p>
                        )}
                      </div>
                    </>
                  )}
                </div>
              </section>

              {/* Classificação */}
              <section className="bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3">
                <h3 className="text-[9px] font-black text-indigo-500 uppercase tracking-widest">
                  Classificação
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[6px] text-slate-400 font-black uppercase">Esfera</label>
                    {isEditing ? (
                      <select
                        className="w-full text-[10px] font-black uppercase bg-white"
                        value={formData.esfera}
                        onChange={e => handleChange('esfera', e.target.value)}
                      >
                        <option value="Federal">Federal</option>
                        <option value="Estadual">Estadual</option>
                        <option value="Outros">Outros</option>
                      </select>
                    ) : (
                      <p className="text-[10px] font-black uppercase">{formData.esfera}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-[6px] text-slate-400 font-black uppercase">Sistema</label>
                    {isEditing ? (
                      <select
                        className="w-full text-[10px] font-black uppercase bg-white"
                        value={formData.sistema}
                        onChange={e => handleChange('sistema', e.target.value)}
                      >
                        <option value="Transferegov">Transferegov</option>
                        <option value="INVESTSUS">INVESTSUS</option>
                        <option value="SISMOB">SISMOB</option>
                        <option value="SIMEC">SIMEC</option>
                        <option value="Outros">Outros</option>
                      </select>
                    ) : (
                      <p className="text-[10px] font-black uppercase">{formData.sistema}</p>
                    )}
                  </div>
                </div>
                <div>
                  <label className="block text-[6px] text-slate-400 font-black uppercase">
                    Órgão Concedente
                  </label>
                  {isEditing ? (
                    <input
                      className="w-full text-[10px] font-black uppercase bg-white border-b"
                      value={formData.ministerioSecretaria || ''}
                      onChange={e => handleChange('ministerioSecretaria', e.target.value)}
                    />
                  ) : (
                    <p className="text-[10px] font-black uppercase">
                      {formData.ministerioSecretaria || 'NÃO IDENTIFICADO'}
                    </p>
                  )}
                </div>

                {type === 'PROPOSAL' && formData.vinculoOrcamentario !== 'NENHUM' && (
                  <div className="mt-2 p-2 bg-indigo-50 border border-indigo-100 rounded-lg">
                    <label className="block text-[6px] text-indigo-400 font-black uppercase">
                      Portaria de Custeio
                    </label>
                    {isEditing ? (
                      <input
                        className="w-full text-[10px] font-black uppercase bg-white border-b text-indigo-600"
                        value={formData.portaria || ''}
                        onChange={e => handleChange('portaria', e.target.value)}
                        placeholder="Ex: Portaria GM/MS nº 3.000"
                      />
                    ) : (
                      <p className="text-[10px] font-black uppercase text-indigo-600">
                        {formData.portaria || 'NÃO INFORMADA'}
                      </p>
                    )}
                  </div>
                )}
              </section>
            </div>

            {/* ── Coluna Direita ───────────────────────────────── */}
            <div className="md:col-span-2 space-y-6">
              <section>
                <h3 className="text-[9px] font-black text-slate-400 uppercase tracking-widest mb-3 border-b pb-1">
                  Objeto e Investimento
                </h3>
                <div className="space-y-4">
                  {isEditing ? (
                    <textarea
                      rows={3}
                      className="w-full text-lg font-black text-slate-900 uppercase bg-slate-50 p-2 rounded-lg"
                      value={formData.objeto || ''}
                      onChange={e => handleChange('objeto', e.target.value)}
                    />
                  ) : (
                    <p className="text-lg font-black text-slate-900 leading-tight uppercase">
                      {formData.objeto}
                    </p>
                  )}

                  <div className="grid grid-cols-3 gap-3">
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 text-center">
                      <label className="block text-[7px] font-black uppercase text-slate-400">Repasse</label>
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          className="w-full text-xs font-black text-center bg-transparent"
                          value={formData.valorConcedente || 0}
                          onChange={e => handleChange('valorConcedente', Number(e.target.value))}
                        />
                      ) : (
                        <p className="text-xs font-black">{formatCurrency(formData.valorConcedente || 0)}</p>
                      )}
                    </div>
                    <div className="bg-slate-50 p-3 rounded-lg border border-slate-100 text-center">
                      <label className="block text-[7px] font-black uppercase text-slate-400">Contrapart.</label>
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          className="w-full text-xs font-black text-center bg-transparent"
                          value={formData.contrapartida || 0}
                          onChange={e => handleChange('contrapartida', Number(e.target.value))}
                        />
                      ) : (
                        <p className="text-xs font-black">{formatCurrency(formData.contrapartida || 0)}</p>
                      )}
                    </div>
                    <div className="bg-indigo-600 p-3 rounded-lg text-white text-center">
                      <label className="block text-[7px] font-black uppercase text-indigo-200">Total</label>
                      <p className="text-xs font-black">
                        {formatCurrency((formData.valorConcedente || 0) + (formData.contrapartida || 0))}
                      </p>
                    </div>
                  </div>
                </div>
              </section>

              {/* Empresa Ganhadora */}
              {type === 'AGREEMENT' && (
                <section className="space-y-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[7px] text-slate-400 font-black uppercase">
                        Empresa Ganhadora
                      </label>
                      {isEditing ? (
                        <input
                          className="w-full text-xs font-bold bg-slate-50 border-b"
                          value={formData.empresaGanhadora || ''}
                          onChange={e => handleChange('empresaGanhadora', e.target.value)}
                        />
                      ) : (
                        <p className="text-xs font-bold">{formData.empresaGanhadora || '-'}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-[7px] text-slate-400 font-black uppercase">
                        Vigência Contrato Empresa
                      </label>
                      {isEditing ? (
                        <input
                          type="text"
                          className="w-full text-xs font-bold bg-slate-50 border-b"
                          value={formData.vigenciaContratoEmpresa || ''}
                          onChange={e => handleChange('vigenciaContratoEmpresa', e.target.value)}
                        />
                      ) : (
                        <p className="text-xs font-bold">
                          {formatVigencia(formData.vigenciaContratoEmpresa)} {/* ✅ */}
                        </p>
                      )}
                    </div>
                  </div>
                </section>
              )}
            </div>
          </div>

          {/* Rodapé */}
          <div className="pt-10 border-t border-slate-100 flex items-center justify-between text-[8px] text-slate-400 uppercase font-bold">
            <p>ASSP - Assessoria & Planejamento Inteligente</p>
            <p>Emitido em: {new Date().toLocaleString('pt-BR')}</p>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          TAB: NOTAS
      ══════════════════════════════════════════════════════════ */}
      {activeTab === 'NOTES' && (
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 space-y-6 shadow-sm">
          <h2 className="text-lg font-black uppercase text-slate-800">Situação e Notas Técnicas</h2>
          {isEditing ? (
            <div className="space-y-4">
              <textarea
                rows={12}
                className="w-full p-4 bg-amber-50 rounded-xl border border-amber-100 text-sm font-medium text-slate-700 focus:ring-2 focus:ring-amber-500 outline-none resize-none"
                placeholder="Descreva a situação atual, pendências e notas técnicas..."
                value={formData.notasTecnicasASSP || ''}
                onChange={e => handleChange('notasTecnicasASSP', e.target.value)}
              />
              <div className="flex justify-end">
                <button
                  onClick={handleSave}
                  className="px-6 py-2 bg-emerald-600 text-white rounded-lg font-bold shadow-lg shadow-emerald-200 hover:bg-emerald-700"
                >
                  Salvar Notas
                </button>
              </div>
            </div>
          ) : (
            <div className="p-6 bg-amber-50 rounded-xl border border-amber-100 min-h-[200px]">
              <p className="whitespace-pre-wrap text-sm font-medium text-slate-700">
                {formData.notasTecnicasASSP || 'Nenhuma nota técnica registrada.'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          TAB: DOCUMENTOS
      ══════════════════════════════════════════════════════════ */}
      {activeTab === 'DOCUMENTS' && (
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 space-y-6 shadow-sm">
          <h2 className="text-lg font-black uppercase text-slate-800">Documentos do Drive</h2>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase mb-2">
                Link da Pasta no Google Drive
              </label>
              {isEditing ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    className="flex-1 p-3 bg-slate-50 rounded-xl border border-slate-200"
                    value={formData.documentosUrl || ''}
                    onChange={e => handleChange('documentosUrl', e.target.value)}
                    placeholder="https://drive.google.com/..."
                  />
                  <button
                    onClick={handleSave}
                    className="px-4 py-2 bg-indigo-600 text-white rounded-xl font-bold"
                  >
                    Salvar
                  </button>
                </div>
              ) : (
                <div className="flex items-center space-x-2 p-4 bg-slate-50 rounded-xl border border-slate-100">
                  <LinkIcon size={20} className="text-indigo-500" />
                  {formData.documentosUrl ? (
                    <a
                      href={formData.documentosUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-indigo-600 font-bold hover:underline truncate flex-1"
                    >
                      {formData.documentosUrl}
                    </a>
                  ) : (
                    <span className="text-slate-400 italic">Nenhum link configurado.</span>
                  )}
                </div>
              )}
            </div>

            <div className="border-t pt-6">
              <h3 className="text-sm font-bold text-slate-400 uppercase mb-4">Pré-visualização (Mock)</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {MOCK_DOCS.filter(d => d.entityId === id).map(doc => (
                  <div
                    key={doc.id}
                    className="p-4 border rounded-xl flex items-center space-x-3 hover:bg-slate-50 cursor-pointer"
                  >
                    <FileText className="text-slate-400" />
                    <div>
                      <p className="font-bold text-slate-700 text-sm">{doc.nomeDocumento}</p>
                      <p className="text-[10px] text-slate-400 uppercase">
                        {doc.tipoDocumento} • {doc.size}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          TAB: GMAIL
      ══════════════════════════════════════════════════════════ */}
      {activeTab === 'GMAIL' && (
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 space-y-6 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black uppercase text-slate-800">Sincronização com Gmail</h2>
            <button className="px-4 py-2 bg-indigo-50 text-indigo-600 rounded-lg text-xs font-bold uppercase hover:bg-indigo-100 transition-colors">
              Sincronizar Agora
            </button>
          </div>

          <div className="bg-indigo-50/50 p-6 rounded-2xl border border-indigo-100 text-center">
            <Mail size={40} className="mx-auto text-indigo-300 mb-4" />
            <h3 className="text-indigo-900 font-bold mb-2">Monitoramento Automático</h3>
            <p className="text-sm text-indigo-700/70 max-w-lg mx-auto">
              O sistema monitora a conta <strong>assppb@gmail.com</strong> buscando e-mails
              com o número do instrumento:
              <span className="inline-block bg-white px-2 py-0.5 rounded ml-1 font-mono text-indigo-600 font-bold">
                {instrumentNumber}
              </span>
            </p>
          </div>

          <div className="space-y-2">
            <h3 className="text-xs font-bold text-slate-400 uppercase">E-mails Encontrados</h3>
            <div className="space-y-3">
              <div className="p-4 border rounded-xl hover:bg-slate-50 transition-colors cursor-pointer">
                <div className="flex justify-between items-start mb-1">
                  <p className="font-bold text-slate-800">
                    Atualização de Status - Convênio {instrumentNumber}
                  </p>
                  <span className="text-[10px] text-slate-400">Há 2 dias</span>
                </div>
                <p className="text-sm text-slate-500 line-clamp-2">
                  Informamos que a documentação foi recebida e encontra-se em análise técnica...
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          TAB: ALERTS
      ══════════════════════════════════════════════════════════ */}
      {activeTab === 'ALERTS' && (
        <div className="bg-white p-8 rounded-[2.5rem] border border-slate-200 space-y-6 shadow-sm">
          <h2 className="text-lg font-black uppercase text-slate-800">Alertas de Prazos</h2>

          <div className="space-y-4">

            {/* ✅ Vigência do Convênio */}
            {formData.vigenciaConvenio && (
              (() => {
                const date = parseSuspensivaDate(formData.vigenciaConvenio);
                const getTimeSafe = (d: Date) => isNaN(d.getTime()) ? null : d.getTime();
                const time = getTimeSafe(date);
                const now = Date.now();

                // Caso falhe o parse nativo, tentamos detectar se o ano é passado via string
                let isActuallyExpired = false;
                if (time) {
                  isActuallyExpired = time < now;
                } else {
                  // Fallback: se tiver "2023", "2024", etc e estivermos em 2026, tá vencido
                  const yearMatch = formData.vigenciaConvenio.match(/\d{4}$/);
                  if (yearMatch) {
                    const year = parseInt(yearMatch[0]);
                    if (year < new Date().getFullYear()) isActuallyExpired = true;
                  }
                }

                const daysLeft = time ? Math.ceil((time - now) / 86_400_000) : -1;
                const isWarning = !isActuallyExpired && time && daysLeft >= 0 && daysLeft <= 90;

                return (
                  <div className={`p-4 rounded-xl border-l-4 ${isActuallyExpired ? 'bg-rose-50 border-rose-500' :
                    isWarning ? 'bg-amber-50 border-amber-500' :
                      'bg-emerald-50 border-emerald-500'
                    }`}>
                    <div className="flex items-start space-x-3">
                      {isActuallyExpired ? (
                        <AlertCircle className="text-rose-600 shrink-0" size={24} />
                      ) : isWarning ? (
                        <Clock className="text-amber-600 shrink-0" size={24} />
                      ) : (
                        <AlertCircle className="text-emerald-600 shrink-0" size={24} />
                      )}
                      <div>
                        <h4 className={`font-bold ${isActuallyExpired ? 'text-rose-800' :
                          isWarning ? 'text-amber-800' :
                            'text-emerald-800'
                          }`}>
                          Vigência do Convênio {isActuallyExpired && '- VENCIDA'}
                        </h4>
                        <p className="text-sm text-slate-600 mt-1">
                          Vigência registrada:{' '}
                          <strong className={isActuallyExpired ? 'text-rose-700' :
                            isWarning ? 'text-amber-700' :
                              'text-emerald-700'
                          }>
                            {formatVigencia(formData.vigenciaConvenio)}
                          </strong>
                        </p>
                        {isWarning && !isActuallyExpired && (
                          <p className="text-xs font-black uppercase mt-2 text-amber-600">
                            Vence em {daysLeft} dias
                          </p>
                        )}
                        {isActuallyExpired && (
                          <p className="text-xs font-black uppercase mt-2 text-rose-600">
                            Atenção: Prazo encerrado
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })()
            )}

            {/* ✅ Cláusula Suspensiva — com correção de fuso horário */}
            {formData.dataClausulaSuspensiva && (
              (() => {
                const deadline = parseSuspensivaDate(formData.dataClausulaSuspensiva);
                const daysToDeadline = Math.ceil(
                  (deadline.getTime() - Date.now()) / 86_400_000
                );
                const isCritical = daysToDeadline <= 60;

                return (
                  <div className={`p-4 rounded-xl border-l-4 ${isCritical
                    ? 'bg-rose-50 border-rose-500'
                    : 'bg-slate-50 border-slate-300'}`}
                  >
                    <div className="flex items-start space-x-3">
                      <Clock
                        className={isCritical ? 'text-rose-500 shrink-0' : 'text-slate-400 shrink-0'}
                        size={24}
                      />
                      <div>
                        <h4 className={`font-bold ${isCritical ? 'text-rose-800' : 'text-slate-700'}`}>
                          Cláusula Suspensiva
                        </h4>
                        <p className="text-sm text-slate-600 mt-1">
                          Prazo limite:{' '}
                          <strong>
                            {deadline.toLocaleDateString('pt-BR')} {/* ✅ sem bug de fuso */}
                          </strong>
                        </p>
                        <p className={`text-xs font-black uppercase mt-2 ${isCritical
                          ? 'text-rose-600'
                          : 'text-slate-400'}`}
                        >
                          {daysToDeadline > 0
                            ? `Faltam ${daysToDeadline} dias`
                            : 'Prazo Esgotado'}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })()
            )}

            {/* Sem datas configuradas */}
            {!formData.vigenciaConvenio && !formData.dataClausulaSuspensiva && (
              <div className="text-center py-8 text-slate-400">
                <AlertCircle size={36} className="mx-auto mb-3 opacity-30" />
                <p className="font-bold">Sem datas configuradas para gerar alertas.</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          LAYOUT CONSOLIDADO PARA IMPRESSÃO (ESCONDIDO NO DOM)
      ══════════════════════════════════════════════════════════ */}
      <div style={{ position: 'fixed', left: 0, top: 0, zIndex: -100, opacity: 0, pointerEvents: 'none' }}>
        <div id="sheet-to-print" className="p-10 bg-white space-y-6 pdf-content text-slate-900 border border-slate-200" style={{ width: '1122px', boxSizing: 'border-box' }}>

          {/* Header Identidade Visual */}
          <div className="flex items-center justify-between border-b-4 border-slate-900 pb-6 mb-6">
            <div className="flex items-center space-x-6">
              <img src={ASSP_LOGO} alt="ASSP Logo" className="h-14 w-auto" />
              <div>
                <h1 className="text-xl font-black uppercase tracking-tighter leading-tight">
                  {type === 'PROPOSAL' ? 'Ficha de Detalhamento da Proposta' : 'Ficha Técnica do Instrumento / Convênio'}
                </h1>
                <div className="flex items-center space-x-2 mt-1">
                  <p className="text-indigo-600 font-extrabold tracking-widest uppercase text-[10px]">
                    ASSP Assessoria & Planejamento
                  </p>
                  <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
                  <p className="text-slate-500 font-bold uppercase text-[10px]">
                    {municipality?.nome} - {instrumentNumber}
                  </p>
                </div>
              </div>
            </div>
            <div className="text-right">
              <div className="px-3 py-1 bg-slate-900 text-white rounded-lg text-[10px] font-black uppercase inline-block">
                Status: {formData.status}
              </div>
              <p className="text-[8px] text-slate-400 font-black uppercase mt-2">Emissão: {new Date().toLocaleDateString('pt-BR')}</p>
            </div>
          </div>

          <div className="grid grid-cols-12 gap-8">
            {/* Coluna Lateral - Identificação (4/12) */}
            <div className="col-span-4 space-y-6">
              <section className="bg-slate-50/50 p-5 rounded-2xl border border-slate-100">
                <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-4 border-b pb-1">Identificação</h3>
                <div className="space-y-4">
                  <div>
                    <label className="block text-[8px] text-slate-400 font-black uppercase">Município</label>
                    <p className="text-sm font-black text-slate-800">{municipality?.nome}</p>
                  </div>
                  <div>
                    <label className="block text-[8px] text-slate-400 font-black uppercase">Nº Instrumento</label>
                    <p className="text-sm font-black text-indigo-600">{instrumentNumber}</p>
                  </div>
                  {formData.contratoGigov && (
                    <div>
                      <label className="block text-[8px] text-amber-600 font-black uppercase">Nº Contrato GIGOV</label>
                      <p className="text-sm font-black text-amber-700">{formData.contratoGigov}</p>
                    </div>
                  )}
                  {type === 'AGREEMENT' && (
                    <div>
                      <label className="block text-[8px] text-emerald-600 font-black uppercase">Vigência do Convênio</label>
                      <p className="text-sm font-black text-emerald-700">{formatVigencia(formData.vigenciaConvenio)}</p>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                    <div>
                      <label className="block text-[7px] text-slate-400 font-black uppercase">Esfera</label>
                      <p className="text-[9px] font-black uppercase text-slate-700">{formData.esfera}</p>
                    </div>
                    <div>
                      <label className="block text-[7px] text-slate-400 font-black uppercase">Sistema</label>
                      <p className="text-[9px] font-black uppercase text-slate-700">{formData.sistema}</p>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[7px] text-slate-400 font-black uppercase">Órgão Concedente</label>
                    <p className="text-[9px] font-black uppercase text-slate-700">{formData.ministerioSecretaria || 'N/I'}</p>
                  </div>
                </div>
              </section>

              {/* Alertas integrados na lateral */}
              <section className="bg-rose-50/30 p-5 rounded-2xl border border-rose-100">
                <h3 className="text-[10px] font-black text-rose-400 uppercase tracking-widest mb-4 border-b border-rose-100 pb-1">Alertas e Prazos</h3>
                <div className="space-y-4">
                  {formData.dataClausulaSuspensiva && (
                    <div>
                      <label className="block text-[7px] text-rose-400 font-black uppercase">Cláusula Suspensiva</label>
                      <p className="text-sm font-black text-rose-700">
                        {parseSuspensivaDate(formData.dataClausulaSuspensiva).toLocaleDateString('pt-BR')}
                      </p>
                    </div>
                  )}
                  {type === 'AGREEMENT' && formData.vigenciaConvenio && (
                    <div>
                      <label className="block text-[7px] text-slate-400 font-black uppercase">Vigência Convênio</label>
                      <p className="text-sm font-black text-slate-800">{formatVigencia(formData.vigenciaConvenio)}</p>
                    </div>
                  )}
                  {(!formData.vigenciaConvenio && !formData.dataClausulaSuspensiva) && (
                    <p className="text-[9px] text-slate-400 italic">Sem prazos críticos.</p>
                  )}
                </div>
              </section>
            </div>

            {/* Coluna Principal - Conteúdo (8/12) */}
            <div className="col-span-8 space-y-6">
              <section>
                <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 border-b pb-1">Objeto do Instrumento</h3>
                <p className="text-xl font-black text-slate-900 leading-tight uppercase mb-6">{formData.objeto}</p>

                <div className="grid grid-cols-3 gap-4">
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-center">
                    <label className="block text-[8px] font-black text-slate-400 uppercase">Repasse (Concedente)</label>
                    <p className="text-lg font-black">{formatCurrency(formData.valorConcedente || 0)}</p>
                  </div>
                  <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-center">
                    <label className="block text-[8px] font-black text-slate-400 uppercase">Contrapartida</label>
                    <p className="text-lg font-black">{formatCurrency(formData.contrapartida || 0)}</p>
                  </div>
                  <div className="bg-indigo-600 p-4 rounded-xl text-white text-center">
                    <label className="block text-[8px] font-black uppercase text-indigo-200">Investimento Total</label>
                    <p className="text-xl font-black">{formatCurrency((formData.valorConcedente || 0) + (formData.contrapartida || 0))}</p>
                  </div>
                </div>
              </section>

              <section>
                <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 border-b pb-1">Situação / Notas Técnicas ASSP</h3>
                <div className="p-5 bg-amber-50 rounded-2xl border border-amber-100 min-h-[120px]">
                  <p className="text-[10px] font-medium text-slate-700 whitespace-pre-wrap italic leading-relaxed">
                    {formData.notasTecnicasASSP || "Nenhuma nota técnica registrada até o momento."}
                  </p>
                </div>
              </section>

              <div className="grid grid-cols-2 gap-6">
                {/* Documentação */}
                <section>
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 border-b pb-1">Documentos (Drive)</h3>
                  <div className="space-y-2">
                    {MOCK_DOCS.filter(d => d.entityId === id).length > 0 ? (
                      MOCK_DOCS.filter(d => d.entityId === id).slice(0, 5).map(doc => (
                        <div key={doc.id} className="p-2 border border-slate-100 rounded-lg flex items-center justify-between">
                          <span className="text-[9px] font-bold text-slate-600 truncate mr-2">{doc.nomeDocumento}</span>
                          <span className="text-[7px] text-slate-400 uppercase font-black shrink-0">{doc.tipoDocumento}</span>
                        </div>
                      ))
                    ) : (
                      <p className="text-[9px] text-slate-400 italic">Nenhum documento.</p>
                    )}
                  </div>
                </section>

                {/* Mensagens Gmail (Nova Seção) */}
                <section>
                  <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-3 border-b pb-1">Mensagens / Gmail</h3>
                  <div className="space-y-2">
                    <div className="p-2 bg-indigo-50/50 border border-indigo-100 rounded-lg">
                      <p className="text-[9px] font-black text-indigo-900 mb-0.5">Atualização de Status - {instrumentNumber}</p>
                      <p className="text-[8px] text-indigo-700 line-clamp-1 italic">"Documentação recebida e em análise técnica..."</p>
                    </div>
                    <p className="text-[8px] text-slate-400 italic text-center mt-2">Sincronizado via: assppb@gmail.com</p>
                  </div>
                </section>
              </div>
            </div>
          </div>

          {/* Rodapé e Assinaturas */}
          <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-2 gap-20">
            <div className="text-center">
              <div className="h-px bg-slate-900 w-4/5 mx-auto mb-2"></div>
              <p className="text-[9px] font-black uppercase text-slate-900">Analista de Gestão ASSP</p>
              <p className="text-[7px] text-slate-400 uppercase font-bold">ASSP Assessoria & Planejamento</p>
            </div>
            <div className="text-center">
              <div className="h-px bg-slate-900 w-4/5 mx-auto mb-2"></div>
              <p className="text-[9px] font-black uppercase text-slate-900">{municipality?.nome}</p>
              <p className="text-[7px] text-slate-400 uppercase font-bold">Responsável / Gestor Municipal</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TechnicalSheet;
