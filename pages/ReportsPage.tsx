
import React, { useState } from 'react';
import { useData } from '../DataContext';
import {
  BarChart3, Filter, ShieldCheck, FileDown, Search, Info, Loader2
} from 'lucide-react';
import { Proposal, Agreement, PapMacLimit } from '../types';

const ASSP_LOGO = "data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMjAwIiBoZWlnaHQ9IjEwMCIgdmlld0JveD0iMCAwIDIwMCAxMDAiIHhtbG5zPSJodHRwOi8vd3d3LnczLm9yZy8yMDAwL3N2ZyI+CiAgPHRleHQgeD0iNTAlIiB5PSI0MCUiIGRvbWluYW50LWJhc2VsaW5lPSJtaWRkbGUiIHRleHQtYW5jaG9yPSJtaWRkbGUiIGZvbnQtZmFtaWx5PSJTZXJpZiwgR2VvcmdpYSwgUGFsYXRpbm8iIGZvbnQtd2VpZ2h0PSI5MDAiIGZvbnQtc2l6ZT0iNjAiIGZpbGw9IiMxZTI5M2IiPkFTU1A8L3RleHQ+CiAgPGxpbmUgeDE9IjIwIiB5MT0iNjUiIHgyPSIxODAiIHkyPSI2NSIgc3Ryb2tlPSIjMWU0MGFmIiBzdHJva2Utd2lkdGg9IjQiLz4KICA8dGV4dCB4PSI1MCUiIHk9Ijg1JSIgZG9taW5hbnQtYmFzZWxpbmU9Im1pZGRsZSIgdGV4dC1hbmNob3I9Im1pZGRsZSIgZm9udC1mYW1pbHk9IidJbnRlcicsIHNhbnMtc2VyaWYiIGZvbnQtd2VpZ2h0PSJib2xkIiBmb250LXNpemU9IjgiIGZpbGw9IiMxZTI5M2IiIGxldHRlci1zcGFjaW5nPSIxIj5BU1NFU1NPUklBIEUgUExBTkVKQU1FTlRPPC90ZXh0Pgo8L3N2Zz4=";

const ReportsPage: React.FC = () => {
  const { proposals, agreements, municipalities, papMacLimits } = useData();
  const [selectedMunicipalityId, setSelectedMunicipalityId] = useState<string>('ALL');
  const [reportType, setReportType] = useState<'PROPOSALS' | 'AGREEMENTS' | 'PAPMAC'>('PROPOSALS');
  const [isGenerating, setIsGenerating] = useState(false);

  const selectedMunicipality = municipalities.find(m => m.id === selectedMunicipalityId);

  const filteredData = (reportType === 'PROPOSALS' ? proposals : agreements).filter(item =>
    selectedMunicipalityId === 'ALL' || item.municipalityId === selectedMunicipalityId
  );

  const handleDownloadPDF = async () => {
    const element = document.getElementById('report-to-download');
    if (!element) {
      alert("Erro: Conteúdo do relatório não encontrado.");
      return;
    }

    setIsGenerating(true);

    const opt = {
      margin: [5, 5, 5, 5],
      filename: `Relatorio_ASSP_${reportType}_${new Date().toISOString().slice(0, 10)}.pdf`,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: {
        scale: 2,
        useCORS: true,
        logging: false,
        letterRendering: true,
        windowWidth: 1200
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
      alert("Houve um problema com o download automático. O sistema tentará abrir a janela de impressão.");
      window.print();
    } finally {
      setIsGenerating(false);
    }
  };

  // ── Helpers PAP/MAC ──────────────────────────────────────────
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

  const safePercent = (used: number, total: number): number => {
    if (!total || isNaN(total) || isNaN(used)) return 0;
    return Math.min((used / total) * 100, 100);
  };

  const totalValue = filteredData.reduce((acc, curr) => acc + curr.valorTotal, 0);
  const totalConcedente = filteredData.reduce((acc, curr) => acc + (curr.valorConcedente || 0), 0);
  const totalContrapartida = filteredData.reduce((acc, curr) => acc + (curr.contrapartida || 0), 0);

  const papMacFiltered = papMacLimits.filter(l =>
    selectedMunicipalityId === 'ALL' || l.municipalityId === selectedMunicipalityId
  );

  const hasData = reportType === 'PAPMAC' ? papMacFiltered.length > 0 : filteredData.length > 0;

  const formatCurrency = (val: number) =>
    new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(val);

  return (
    <div className="space-y-8">
      {/* Filtros e Controles */}
      <div className="bg-white p-8 rounded-3xl shadow-sm border border-slate-100 space-y-6 no-print">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="bg-indigo-600 p-2 rounded-xl text-white shadow-lg shadow-indigo-200">
              <Filter size={20} />
            </div>
            <h2 className="text-lg font-bold text-slate-800">Filtros do Relatório</h2>
          </div>
          <div className="bg-emerald-50 px-4 py-2 rounded-xl border border-emerald-100 flex items-center space-x-2">
            <ShieldCheck size={16} className="text-emerald-600" />
            <span className="text-xs font-bold text-emerald-700 uppercase tracking-tight">Layout Oficial A4 Paisagem</span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Prefeitura</label>
            <select
              value={selectedMunicipalityId}
              onChange={e => setSelectedMunicipalityId(e.target.value)}
              className="w-full px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-indigo-500 appearance-none font-medium"
            >
              <option value="ALL">Todas as Prefeituras</option>
              {municipalities.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-400 uppercase mb-2">Tipo de Instrumento</label>
            <div className="flex bg-slate-100 p-1 rounded-xl">
              <button
                onClick={() => setReportType('PROPOSALS')}
                className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${reportType === 'PROPOSALS' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500'}`}
              >
                Propostas
              </button>
              <button
                onClick={() => setReportType('AGREEMENTS')}
                className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${reportType === 'AGREEMENTS' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500'}`}
              >
                Convênios
              </button>
              <button
                onClick={() => setReportType('PAPMAC')}
                className={`flex-1 py-2 rounded-lg text-[10px] font-black uppercase transition-all ${reportType === 'PAPMAC' ? 'bg-white text-indigo-600 shadow-sm' : 'text-slate-500'}`}
              >
                PAP/MAC
              </button>
            </div>
          </div>

          <div className="flex items-end">
            <button
              onClick={handleDownloadPDF}
              disabled={isGenerating}
              className="w-full bg-indigo-600 text-white py-3 rounded-xl font-black uppercase tracking-widest text-xs flex items-center justify-center space-x-2 hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-100 disabled:opacity-50"
            >
              {isGenerating ? <Loader2 size={18} className="animate-spin" /> : <FileDown size={18} />}
              <span>{isGenerating ? 'Gerando Relatório...' : 'Baixar PDF'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Relatório Digital / Exportação */}
      <div id="report-to-download" className="bg-white p-6 md:p-10 rounded-[2rem] border border-slate-200 pdf-content">
        <div className="flex items-center justify-between border-b-4 border-slate-900 pb-6 mb-8">
          <div className="flex items-center space-x-6">
            <div className="bg-white p-2 border border-slate-200 rounded-xl shadow-sm">
              <img src={ASSP_LOGO} alt="ASSP Logo" className="h-16 w-auto" />
            </div>
            <div>
              <h1 className="text-xl font-black uppercase tracking-tighter leading-tight">Relatório de Gestão - ASSP</h1>
              <div className="flex items-center space-x-2 mt-1">
                <p className="text-indigo-600 font-black uppercase text-[10px] tracking-widest">
                  {reportType === 'PROPOSALS' ? 'LISTAGEM DE PROPOSTAS' : reportType === 'AGREEMENTS' ? 'LISTAGEM DE CONVÊNIOS' : 'DEMONSTRATIVO DE SALDOS PAP/MAC'}
                </p>
                <span className="w-1 h-1 bg-slate-300 rounded-full"></span>
                <p className="text-slate-500 font-bold uppercase text-[10px]">
                  {selectedMunicipalityId === 'ALL' ? 'Paraíba (Geral)' : `Município: ${selectedMunicipality?.nome}`}
                </p>
              </div>
            </div>
          </div>
          <div className="text-right">
            <p className="text-[10px] text-slate-400 font-black uppercase tracking-widest">Emissão: {new Date().toLocaleDateString('pt-BR')}</p>
          </div>
        </div>

        {hasData ? (
          <div className="overflow-visible">
            {reportType === 'PAPMAC' ? (
              <table className="w-full text-left border-collapse table-auto">
                <thead>
                  <tr className="bg-slate-900 text-white text-[8px] font-black uppercase tracking-widest">
                    <th className="py-2 px-1 border border-slate-800">Portaria / Fonte</th>
                    <th className="py-2 px-1 border border-slate-800 text-center">Competência</th>
                    <th className="py-2 px-1 border border-slate-800">Notas/Observações</th>
                    <th className="py-2 px-1 border border-slate-800 text-right">Teto PAP</th>
                    <th className="py-2 px-1 border border-slate-800 text-right">Utilizado PAP</th>
                    <th className="py-2 px-1 border border-slate-800 text-right">Saldo PAP</th>
                    <th className="py-2 px-1 border border-slate-800 text-right">Teto MAC</th>
                    <th className="py-2 px-1 border border-slate-800 text-right">Utilizado MAC</th>
                    <th className="py-2 px-1 border border-slate-800 text-right">Saldo MAC</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {Array.from(new Set(papMacFiltered.map(item => item.municipalityId))).map(mId => {
                    const municipality = municipalities.find(m => m.id === mId);
                    const muniLimits = papMacFiltered.filter(l => l.municipalityId === mId);

                    return (
                      <React.Fragment key={mId}>
                        <tr className="bg-slate-50">
                          <td colSpan={9} className="py-3 px-4 border border-slate-200 font-black text-[10px] text-indigo-600 uppercase tracking-widest">
                            {municipality?.nome || 'Município Desconhecido'}
                          </td>
                        </tr>
                        {muniLimits.map(item => {
                          const usedPAP = calculateUsage(item.municipalityId, 'PAP', item.fonte);
                          const usedMAC = calculateUsage(item.municipalityId, 'MAC', item.fonte);
                          const balancePAP = (Number(item.limitePAP) || 0) - usedPAP;
                          const balanceMAC = (Number(item.limiteMAC) || 0) - usedMAC;
                          const pPAP = safePercent(usedPAP, Number(item.limitePAP) || 0);
                          const pMAC = safePercent(usedMAC, Number(item.limiteMAC) || 0);

                          const portariaNorm = item.fonte ? normalizePortaria(item.fonte) : '';
                          const relatedProposals = proposals.filter(p =>
                            p.municipalityId === item.municipalityId &&
                            (p.vinculoOrcamentario === 'PAP' || p.vinculoOrcamentario === 'MAC') &&
                            (!portariaNorm || (p.portaria && normalizePortaria(p.portaria) === portariaNorm))
                          );
                          const relatedAgreements = agreements.filter(a =>
                            a.municipalityId === item.municipalityId &&
                            (a.vinculoOrcamentario === 'PAP' || a.vinculoOrcamentario === 'MAC') &&
                            (!portariaNorm || (a.portaria && normalizePortaria(a.portaria) === portariaNorm))
                          );

                          return (
                            <React.Fragment key={item.id}>
                              <tr className="text-[8px]">
                                <td className="py-2 px-1 border border-slate-200 font-bold uppercase pl-4 italic text-slate-400 break-words">
                                  ↳ {item.fonte}
                                </td>
                                <td className="py-2 px-1 border border-slate-200 text-center font-bold">
                                  {item.competencia}
                                </td>
                                <td className="py-2 px-1 border border-slate-200 font-medium break-words">
                                  {item.observacoes || 'Sem observações'}
                                </td>
                                <td className="py-2 px-1 border border-slate-200 text-right font-bold">
                                  {formatCurrency(item.limitePAP)}
                                </td>
                                <td className="py-2 px-1 border border-slate-200 text-right text-slate-500">
                                  {formatCurrency(usedPAP)} ({pPAP.toFixed(1)}%)
                                </td>
                                <td className={`py-2 px-1 border border-slate-200 text-right font-black ${balancePAP < 0 ? 'text-rose-600' : 'text-emerald-700'}`}>
                                  {formatCurrency(balancePAP)}
                                </td>
                                <td className="py-2 px-1 border border-slate-200 text-right font-bold">
                                  {formatCurrency(item.limiteMAC)}
                                </td>
                                <td className="py-2 px-1 border border-slate-200 text-right text-slate-500">
                                  {formatCurrency(usedMAC)} ({pMAC.toFixed(1)}%)
                                </td>
                                <td className={`py-2 px-1 border border-slate-200 text-right font-black ${balanceMAC < 0 ? 'text-rose-600' : 'text-indigo-700'}`}>
                                  {formatCurrency(balanceMAC)}
                                </td>
                              </tr>
                              {(relatedProposals.length > 0 || relatedAgreements.length > 0) && (
                                <tr className="bg-slate-50/50">
                                  <td colSpan={9} className="p-0 border border-slate-200">
                                    <div className="px-6 py-2 space-y-1">
                                      <p className="text-[6px] font-black text-slate-400 uppercase tracking-tighter mb-1">Detalhamento de Verbas Induzidas:</p>
                                      {relatedProposals.map(p => (
                                        <div key={p.id} className="flex justify-between items-center text-[7px] border-b border-slate-100 last:border-0 pb-0.5">
                                          <span className="font-bold text-slate-600">PROPOSTA {p.proposalNumber} - {p.objeto.substring(0, 50)}...</span>
                                          <span className="font-black text-indigo-600">[{p.vinculoOrcamentario}] {formatCurrency(p.valorTotal)}</span>
                                        </div>
                                      ))}
                                      {relatedAgreements.map(a => (
                                        <div key={a.id} className="flex justify-between items-center text-[7px] border-b border-slate-100 last:border-0 pb-0.5">
                                          <span className="font-bold text-slate-600">CONVÊNIO {a.agreementNumber} - {a.objeto.substring(0, 50)}...</span>
                                          <span className="font-black text-emerald-600">[{a.vinculoOrcamentario}] {formatCurrency(a.valorTotal)}</span>
                                        </div>
                                      ))}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </React.Fragment>
                    );
                  })}
                </tbody>
                <tfoot className="bg-slate-900 text-white text-[9px] font-black uppercase">
                  <tr>
                    <td colSpan={3} className="py-4 px-3 border border-slate-800 text-center">TOTAIS CONSOLIDADOS</td>
                    <td className="py-4 px-3 text-right border border-slate-800">
                      {formatCurrency(papMacFiltered.reduce((acc, curr) => acc + (Number(curr.limitePAP) || 0), 0))}
                    </td>
                    <td className="py-4 px-3 text-right border border-slate-800 text-slate-400">
                      {formatCurrency(papMacFiltered.reduce((acc, curr) => acc + calculateUsage(curr.municipalityId, 'PAP', curr.fonte), 0))}
                    </td>
                    <td className="py-4 px-3 text-right border border-slate-800 text-indigo-400">
                      {formatCurrency(papMacFiltered.reduce((acc, curr) => acc + ((Number(curr.limitePAP) || 0) - calculateUsage(curr.municipalityId, 'PAP', curr.fonte)), 0))}
                    </td>
                    <td className="py-4 px-3 text-right border border-slate-800">
                      {formatCurrency(papMacFiltered.reduce((acc, curr) => acc + (Number(curr.limiteMAC) || 0), 0))}
                    </td>
                    <td className="py-4 px-3 text-right border border-slate-800 text-slate-400">
                      {formatCurrency(papMacFiltered.reduce((acc, curr) => acc + calculateUsage(curr.municipalityId, 'MAC', curr.fonte), 0))}
                    </td>
                    <td className="py-4 px-3 text-right border border-slate-800 text-indigo-400">
                      {formatCurrency(papMacFiltered.reduce((acc, curr) => acc + ((Number(curr.limiteMAC) || 0) - calculateUsage(curr.municipalityId, 'MAC', curr.fonte)), 0))}
                    </td>
                  </tr>
                </tfoot>
              </table>
            ) : (
              <table className="w-full text-left border-collapse table-auto">
                <thead>
                  <tr className="bg-slate-900 text-white text-[8px] font-black uppercase tracking-widest">
                    <th className="py-2 px-1 border border-slate-800">Nº / Prefeitura</th>
                    <th className="py-2 px-1 border border-slate-800 w-1/6">Objeto</th>
                    <th className="py-2 px-1 border border-slate-800">Tipo/Esfera</th>
                    <th className="py-2 px-1 border border-slate-800">Parlamentar</th>
                    <th className="py-2 px-1 border border-slate-800 text-right">Repasse</th>
                    <th className="py-2 px-1 border border-slate-800 text-right">Contrapart.</th>
                    <th className="py-2 px-1 border border-slate-800 text-right">Total</th>
                    <th className="py-2 px-1 border border-slate-800 text-center">Início/Fim</th>
                    <th className="py-2 px-1 border border-slate-800 text-center">Status</th>
                    <th className="py-2 px-1 border border-slate-800 w-1/6">Notas ASSP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {filteredData.map(item => (
                    <tr key={item.id} className="text-[8px]">
                      <td className="py-2 px-1 align-top border border-slate-200">
                        <p className="font-black text-indigo-600">
                          {'proposalNumber' in item ? item.proposalNumber : item.agreementNumber}
                        </p>
                        <p className="font-bold text-slate-400 uppercase mt-0.5">
                          {municipalities.find(m => m.id === item.municipalityId)?.nome}
                        </p>
                      </td>
                      <td className="py-2 px-1 align-top border border-slate-200 w-1/5">
                        <p className="font-bold text-slate-900 uppercase leading-tight break-words">{item.objeto}</p>
                        <p className="text-[6px] text-indigo-500 font-bold mt-1 uppercase tracking-tight break-words">{item.programa}</p>
                      </td>
                      <td className="py-2 px-1 align-top border border-slate-200">
                        <p className="font-black uppercase text-slate-500">{item.esfera}</p>
                        <p className="font-bold text-slate-800">{item.tipo}</p>
                      </td>
                      <td className="py-2 px-1 align-top border border-slate-200 font-bold uppercase text-slate-700">
                        {item.parlamentar || '-'}
                      </td>
                      <td className="py-2 px-1 align-top text-right border border-slate-200 font-bold text-slate-800">
                        {formatCurrency(item.valorConcedente || 0)}
                      </td>
                      <td className="py-2 px-1 align-top text-right border border-slate-200 font-bold text-slate-800">
                        {formatCurrency(item.contrapartida || 0)}
                      </td>
                      <td className="py-2 px-1 align-top text-right border border-slate-200 font-black text-slate-900">
                        {formatCurrency(item.valorTotal)}
                      </td>
                      <td className="py-2 px-1 align-top text-center border border-slate-200">
                        <p>{reportType === 'AGREEMENTS'
                          ? (item as Agreement).vigenciaConvenio || '-'
                          : new Date((item as Proposal).dataCadastro).toLocaleDateString('pt-BR')}
                        </p>
                        <p className="font-bold text-indigo-600">
                          {reportType === 'AGREEMENTS' ? '' : '-'}
                        </p>
                      </td>
                      <td className="py-2 px-1 align-top text-center border border-slate-200">
                        <span className="inline-block px-1.5 py-0.5 bg-slate-100 border border-slate-200 rounded font-black text-slate-900 uppercase">
                          {item.status}
                        </span>
                      </td>
                      <td className="py-2 px-1 align-top border border-slate-200 italic text-slate-500 leading-tight break-words">
                        {item.notasTecnicasASSP || "-"}
                        {item.origemRecurso === 'Contrato GIGOV' && item.dataClausulaSuspensiva && (
                          <p className="mt-1 text-amber-600 font-bold">Claus. Susp.: {new Date(item.dataClausulaSuspensiva).toLocaleDateString('pt-BR')}</p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot className="bg-slate-900 text-white text-[7px] font-black uppercase">
                  <tr>
                    <td colSpan={4} className="py-2 px-3 border border-slate-800">Totais consolidados do período</td>
                    <td className="py-2 px-3 text-right border border-slate-800">{formatCurrency(totalConcedente)}</td>
                    <td className="py-2 px-3 text-right border border-slate-800">{formatCurrency(totalContrapartida)}</td>
                    <td className="py-2 px-3 text-right border border-slate-800 text-indigo-400 font-black">{formatCurrency(totalValue)}</td>
                    <td colSpan={3} className="py-2 px-3 text-center border border-slate-800">{filteredData.length} Itens Encontrados</td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        ) : (
          <div className="py-20 text-center">
            <p className="text-slate-400 font-black uppercase tracking-widest text-sm">Nenhum registro para exibir nos filtros atuais.</p>
          </div>
        )}

        <div className="mt-20 pt-10 border-t border-slate-200 grid grid-cols-2 gap-20">
          <div className="text-center">
            <div className="h-px bg-slate-900 w-full mb-2"></div>
            <p className="text-[10px] font-black uppercase text-slate-900">Responsável ASSP</p>
          </div>
          <div className="text-center">
            <div className="h-px bg-slate-900 w-full mb-2"></div>
            <p className="text-[10px] font-black uppercase text-slate-900">Prefeito / Gestor Municipal</p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportsPage;
