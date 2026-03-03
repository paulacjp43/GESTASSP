import React, { useState, useRef, useEffect } from 'react';
import { useData } from '../DataContext';
import { useAuth } from '../App';
import {
    Sparkles, Send, Copy, FileDown, Loader2, RefreshCw,
    FileText, Building2, User as UserIcon, Hash, AlignLeft,
    CheckCircle, AlertCircle, Printer, Edit3, Save, X
} from 'lucide-react';

const BACKEND_URL = 'http://localhost:3001';

// ─────────────────────────────────────────────────────────────
// SYSTEM PROMPT — Agente Gemini para redação de ofícios
// ─────────────────────────────────────────────────────────────
const SYSTEM_PROMPT =
    `Você é um perito em redação oficial da ASSP – Assessoria e Planejamento ` +
    `(Paraíba). Especialista em captação de recursos via Plataforma Transferegov. ` +
    `Redige ofícios formais seguindo o padrão ASSP com tom institucional e ` +
    `linguagem culta. Retorne APENAS o corpo do ofício, sem saudação inicial ` +
    `nem assinatura — esses elementos já constam no template da página.`;

// ─────────────────────────────────────────────────────────────
// TIPOS
// ─────────────────────────────────────────────────────────────
interface ChatMessage {
    role: 'user' | 'assistant';
    text: string;
    timestamp: Date;
}

// ─────────────────────────────────────────────────────────────
// COMPONENTE
// ─────────────────────────────────────────────────────────────
const OficioGeneratorPage: React.FC = () => {
    const { municipalities } = useData();
    const { user } = useAuth();

    // ── Formulário ──────────────────────────────────────────────
    const [municipalityId, setMunicipalityId] = useState(user?.municipalityId || '');
    const [numeroOficio, setNumeroOficio] = useState('');
    const [assunto, setAssunto] = useState('');
    const [destinatarioNome, setDestinatarioNome] = useState('');
    const [destinatarioCargo, setDestinatarioCargo] = useState('');
    const [orgaoDestino, setOrgaoDestino] = useState('');
    const [enderecoDestino, setEnderecoDestino] = useState('');
    const [contexto, setContexto] = useState('');

    // ── Chat ────────────────────────────────────────────────────
    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [chatInput, setChatInput] = useState('');
    const [isGenerating, setIsGenerating] = useState(false);
    const [corpoOficio, setCorpoOficio] = useState('');
    const [isEditing, setIsEditing] = useState(false);
    const chatEndRef = useRef<HTMLDivElement>(null);

    // ── Timbre ──────────────────────────────────────────────────
    const [timbreUri, setTimbreUri] = useState<string | null>(null);
    const [timbreLoading, setTimbreLoading] = useState(false);

    // ── Preview ref ─────────────────────────────────────────────
    const previewRef = useRef<HTMLDivElement>(null);

    // Scroll do chat
    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [messages]);

    // Busca timbre ao trocar município
    useEffect(() => {
        if (!municipalityId) { setTimbreUri(null); return; }
        const muni = municipalities.find(m => m.id === municipalityId);
        if (!muni) return;

        setTimbreLoading(true);
        setTimbreUri(null);
        fetch(`${BACKEND_URL}/api/drive/timbres/${encodeURIComponent(muni.nome)}`)
            .then(r => r.ok ? r.json() : Promise.reject())
            .then(data => setTimbreUri(data.dataUri))
            .catch(() => setTimbreUri(null))
            .finally(() => setTimbreLoading(false));
    }, [municipalityId, municipalities]);

    // ── Dados derivados ─────────────────────────────────────────
    const muni = municipalities.find(m => m.id === municipalityId);
    const hoje = new Date();
    const dataExtenso = hoje.toLocaleDateString('pt-BR', {
        day: 'numeric', month: 'long', year: 'numeric',
    });
    const ano = String(hoje.getFullYear());

    // ── Geração inicial ─────────────────────────────────────────
    const handleGenerate = async () => {
        if (!contexto.trim() || !assunto.trim()) return;

        const userMsg: ChatMessage = {
            role: 'user',
            text: `Gere o corpo de um ofício com o seguinte contexto:\n\nAssunto: ${assunto}\nDestinatário: ${destinatarioNome} — ${destinatarioCargo} (${orgaoDestino})\nMunicípio: ${muni?.nome || '—'}\n\nContexto:\n${contexto}`,
            timestamp: new Date(),
        };

        setMessages(prev => [...prev, userMsg]);
        setIsGenerating(true);

        try {
            const fullPrompt = `${SYSTEM_PROMPT}\n\n${userMsg.text}`;
            const response = await fetch(`${BACKEND_URL}/api/ai/generate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ role: 'user', parts: [{ text: fullPrompt }] }],
                    generationConfig: { temperature: 0.7, maxOutputTokens: 3000, topP: 0.95 },
                }),
            });

            if (!response.ok) {
                const err = await response.json().catch(() => ({ error: 'Erro desconhecido' }));
                throw new Error(err.error || `Erro ${response.status}`);
            }

            const data = await response.json();
            const aiText = data.text || 'Resposta vazia do modelo.';

            setCorpoOficio(aiText);
            setMessages(prev => [...prev, { role: 'assistant', text: aiText, timestamp: new Date() }]);
        } catch (err: any) {
            setMessages(prev => [...prev, {
                role: 'assistant',
                text: `❌ Erro: ${err.message}`,
                timestamp: new Date(),
            }]);
        } finally {
            setIsGenerating(false);
        }
    };

    // ── Refinamento via chat ────────────────────────────────────
    const handleChatSend = async () => {
        if (!chatInput.trim() || isGenerating) return;

        const userMsg: ChatMessage = { role: 'user', text: chatInput, timestamp: new Date() };
        setMessages(prev => [...prev, userMsg]);
        setChatInput('');
        setIsGenerating(true);

        try {
            // Envia histórico + pedido de ajuste
            const prompt =
                `${SYSTEM_PROMPT}\n\nTexto atual do ofício:\n---\n${corpoOficio}\n---\n\n` +
                `Pedido de ajuste do usuário: ${chatInput}\n\n` +
                `Retorne o texto do corpo do ofício COMPLETO com o ajuste aplicado.`;

            const response = await fetch(`${BACKEND_URL}/api/ai/generate`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    contents: [{ role: 'user', parts: [{ text: prompt }] }],
                    generationConfig: { temperature: 0.5, maxOutputTokens: 3000, topP: 0.95 },
                }),
            });

            if (!response.ok) throw new Error(`Erro ${response.status}`);

            const data = await response.json();
            const aiText = data.text || corpoOficio;

            setCorpoOficio(aiText);
            setMessages(prev => [...prev, { role: 'assistant', text: '✅ Texto atualizado com o ajuste solicitado.', timestamp: new Date() }]);
        } catch (err: any) {
            setMessages(prev => [...prev, { role: 'assistant', text: `❌ Erro: ${err.message}`, timestamp: new Date() }]);
        } finally {
            setIsGenerating(false);
        }
    };

    // ── Copiar texto ────────────────────────────────────────────
    const [copied, setCopied] = useState(false);
    const handleCopy = () => {
        navigator.clipboard.writeText(corpoOficio);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    // ── Exportar PDF (via print) ────────────────────────────────
    const handlePrint = () => {
        const printWindow = window.open('', '_blank');
        if (!printWindow) return;

        printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Ofício ${numeroOficio}/${ano}</title>
        <style>
          @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;900&display=swap');
          * { margin: 0; padding: 0; box-sizing: border-box; }
          @page {
            size: A4;
            margin: 0;
          }
          body { 
            font-family: 'Inter', serif; 
            font-size: 12pt; 
            line-height: 1.8; 
            color: #1e293b; 
            padding: 6cm 2cm 4cm 2cm;
            position: relative;
            width: 210mm;
            min-height: 297mm;
            -webkit-print-color-adjust: exact;
            print-color-adjust: exact;
          }
          .timbre-bg {
            position: fixed;
            top: 0;
            left: 0;
            width: 210mm;
            height: 297mm;
            z-index: -1;
            object-fit: fill;
            pointer-events: none;
          }
          .header { text-align: right; margin-bottom: 30px; font-weight: 700; font-size: 11pt; }
          .destinatario { margin-bottom: 20px; font-size: 11pt; }
          .assunto { font-weight: 900; text-transform: uppercase; margin-bottom: 20px; font-size: 10pt; letter-spacing: 1px; }
          .corpo { text-align: justify; white-space: pre-wrap; margin-bottom: 40px; }
          .assinatura { text-align: center; margin-top: 60px; }
          .assinatura .nome { font-weight: 900; font-size: 13pt; text-transform: uppercase; }
          .assinatura .cargo { font-size: 10pt; color: #64748b; }
          .rodape { 
            position: fixed; 
            bottom: 30px; 
            left: 0; 
            width: 100%; 
            text-align: center; 
            font-size: 8pt; 
            color: #94a3b8; 
            font-style: italic; 
            border-top: 1px solid rgba(226, 232, 240, 0.4); 
            padding-top: 10px; 
          }
          @media print { 
            body { padding: 4cm 2cm 3cm 2cm; }
            .timbre-bg {
              position: fixed;
              top: 0;
              left: 0;
              width: 210mm;
              height: 297mm;
            }
          }
        </style>
      </head>
      <body>
        ${timbreUri ? `<img src="${timbreUri}" class="timbre-bg" />` : ''}
        <div class="header">
          Ofício nº ${numeroOficio}/${ano}<br/>
          ${muni?.cidade || muni?.nome || '—'} - PB, ${dataExtenso}
        </div>
        <div class="destinatario">
          Ao Excelentíssimo(a) Senhor(a) <strong>${destinatarioNome}</strong><br/>
          ${destinatarioCargo}<br/>
          ${orgaoDestino}${enderecoDestino ? `<br/>${enderecoDestino}` : ''}
        </div>
        <div class="assunto">Assunto: ${assunto}</div>
        <div class="corpo">Senhor(a) ${destinatarioCargo.split(' ')[0] || 'Ministro'},\n\n${corpoOficio}\n\nAtenciosamente,</div>
        <div class="assinatura">
          <div class="nome">${muni?.responsavelNome || 'Prefeito(a)'}</div>
          <div class="cargo">Prefeito(a) Constitucional</div>
        </div>
        <div class="rodape">Documento elaborado por ASSP – Assessoria e Planejamento</div>
      </body>
      </html>
    `);
        printWindow.document.close();
        // Aguarda a imagem do timbre carregar antes de imprimir
        const timbreImg = printWindow.document.querySelector('.timbre-bg') as HTMLImageElement | null;
        if (timbreImg && !timbreImg.complete) {
            timbreImg.onload = () => setTimeout(() => printWindow.print(), 300);
            timbreImg.onerror = () => setTimeout(() => printWindow.print(), 300);
        } else {
            setTimeout(() => printWindow.print(), 500);
        }
    };

    // ─────────────────────────────────────────────────────────────
    // RENDER
    // ─────────────────────────────────────────────────────────────
    return (
        <div className="flex flex-col lg:flex-row gap-6 h-[calc(100vh-7rem)]">

            {/* ══ PAINEL ESQUERDO — Formulário + Chat ═══════════════════ */}
            <div className="lg:w-[480px] flex flex-col gap-4 shrink-0">

                {/* Formulário */}
                <div className="bg-white rounded-[2rem] shadow-sm border border-slate-100 p-6 space-y-4">
                    <div className="flex items-center space-x-3 mb-2">
                        <div className="bg-indigo-600 p-2.5 rounded-xl text-white shadow-lg shadow-indigo-200">
                            <Sparkles size={20} />
                        </div>
                        <div>
                            <h2 className="text-lg font-black uppercase tracking-tight text-slate-800">Gerador de Ofício</h2>
                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Agente Gemini AI</p>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[9px] font-black text-slate-400 uppercase mb-1 tracking-widest">
                                <Building2 size={10} className="inline mr-1" />Município
                            </label>
                            <select
                                value={municipalityId}
                                onChange={e => setMunicipalityId(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 border-none font-bold text-sm text-slate-700"
                            >
                                <option value="">Selecione...</option>
                                {municipalities.map(m => <option key={m.id} value={m.id}>{m.nome}</option>)}
                            </select>
                        </div>
                        <div>
                            <label className="block text-[9px] font-black text-slate-400 uppercase mb-1 tracking-widest">
                                <Hash size={10} className="inline mr-1" />Nº Ofício
                            </label>
                            <input
                                value={numeroOficio}
                                onChange={e => setNumeroOficio(e.target.value)}
                                placeholder="001"
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 border-none font-bold text-sm"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-[9px] font-black text-slate-400 uppercase mb-1 tracking-widest">
                            <AlignLeft size={10} className="inline mr-1" />Assunto
                        </label>
                        <input
                            value={assunto}
                            onChange={e => setAssunto(e.target.value)}
                            placeholder="Solicitação de liberação de recursos..."
                            className="w-full px-3 py-2 rounded-xl bg-slate-50 border-none font-bold text-sm"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[9px] font-black text-slate-400 uppercase mb-1 tracking-widest">
                                <UserIcon size={10} className="inline mr-1" />Destinatário
                            </label>
                            <input
                                value={destinatarioNome}
                                onChange={e => setDestinatarioNome(e.target.value)}
                                placeholder="Nome completo"
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 border-none text-sm font-medium"
                            />
                        </div>
                        <div>
                            <label className="block text-[9px] font-black text-slate-400 uppercase mb-1 tracking-widest">Cargo</label>
                            <input
                                value={destinatarioCargo}
                                onChange={e => setDestinatarioCargo(e.target.value)}
                                placeholder="Ministro, Secretário..."
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 border-none text-sm font-medium"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div>
                            <label className="block text-[9px] font-black text-slate-400 uppercase mb-1 tracking-widest">Órgão Destino</label>
                            <input
                                value={orgaoDestino}
                                onChange={e => setOrgaoDestino(e.target.value)}
                                placeholder="Ministério da Saúde"
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 border-none text-sm font-medium"
                            />
                        </div>
                        <div>
                            <label className="block text-[9px] font-black text-slate-400 uppercase mb-1 tracking-widest">Endereço</label>
                            <input
                                value={enderecoDestino}
                                onChange={e => setEnderecoDestino(e.target.value)}
                                placeholder="Esplanada dos Ministérios"
                                className="w-full px-3 py-2 rounded-xl bg-slate-50 border-none text-sm font-medium"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-[9px] font-black text-slate-400 uppercase mb-1 tracking-widest">
                            <FileText size={10} className="inline mr-1" />Contexto / Objetivo
                        </label>
                        <textarea
                            value={contexto}
                            onChange={e => setContexto(e.target.value)}
                            rows={3}
                            placeholder="Descreva o objetivo do ofício, tema, dados relevantes..."
                            className="w-full px-3 py-2 rounded-xl bg-slate-50 border-none text-sm font-medium resize-none"
                        />
                    </div>

                    <button
                        onClick={handleGenerate}
                        disabled={isGenerating || !contexto.trim() || !assunto.trim()}
                        className={`w-full py-3 rounded-xl font-black uppercase tracking-widest text-xs flex items-center justify-center gap-2 shadow-lg transition-all
              ${isGenerating
                                ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                                : 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:from-indigo-700 hover:to-purple-700 shadow-indigo-200'
                            }`}
                    >
                        {isGenerating ? <Loader2 size={16} className="animate-spin" /> : <Sparkles size={16} />}
                        {isGenerating ? 'Gerando...' : 'Gerar Ofício com IA'}
                    </button>
                </div>

                {/* Chat de refinamento */}
                <div className="flex-1 bg-white rounded-[2rem] shadow-sm border border-slate-100 flex flex-col min-h-0 overflow-hidden">
                    <div className="px-5 py-3 border-b border-slate-100 flex items-center gap-2">
                        <Sparkles size={14} className="text-purple-500" />
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Chat — Refinar Ofício</span>
                    </div>

                    <div className="flex-1 overflow-y-auto p-4 space-y-3">
                        {messages.length === 0 && (
                            <div className="flex flex-col items-center justify-center h-full text-center">
                                <Sparkles size={32} className="text-slate-200 mb-3" />
                                <p className="text-xs text-slate-400 font-bold">Preencha o formulário e clique em "Gerar"</p>
                                <p className="text-[10px] text-slate-300 mt-1">Depois, use este chat para refinar o texto</p>
                            </div>
                        )}
                        {messages.map((msg, i) => (
                            <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                                <div className={`max-w-[85%] px-4 py-2.5 rounded-2xl text-xs leading-relaxed ${msg.role === 'user'
                                    ? 'bg-indigo-600 text-white rounded-br-md'
                                    : 'bg-slate-100 text-slate-700 rounded-bl-md'
                                    }`}>
                                    {msg.text.length > 200 ? msg.text.slice(0, 200) + '…' : msg.text}
                                </div>
                            </div>
                        ))}
                        {isGenerating && (
                            <div className="flex justify-start">
                                <div className="bg-slate-100 px-4 py-2.5 rounded-2xl rounded-bl-md flex items-center gap-2">
                                    <Loader2 size={14} className="animate-spin text-indigo-500" />
                                    <span className="text-xs text-slate-500 font-bold">Gemini pensando...</span>
                                </div>
                            </div>
                        )}
                        <div ref={chatEndRef} />
                    </div>

                    {corpoOficio && (
                        <div className="p-3 border-t border-slate-100">
                            <div className="flex gap-2">
                                <input
                                    value={chatInput}
                                    onChange={e => setChatInput(e.target.value)}
                                    onKeyDown={e => e.key === 'Enter' && handleChatSend()}
                                    placeholder="Peça um ajuste... (ex: 'mais formal', 'cite a portaria X')"
                                    className="flex-1 px-4 py-2.5 bg-slate-50 rounded-xl text-xs font-medium border-none"
                                    disabled={isGenerating}
                                />
                                <button
                                    onClick={handleChatSend}
                                    disabled={isGenerating || !chatInput.trim()}
                                    className="bg-indigo-600 text-white p-2.5 rounded-xl hover:bg-indigo-700 transition-all disabled:opacity-40"
                                >
                                    <Send size={14} />
                                </button>
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* ══ PAINEL DIREITO — Preview do Ofício ═══════════════════ */}
            <div className="flex-1 bg-white rounded-[2rem] shadow-sm border border-slate-100 flex flex-col min-h-0 overflow-hidden">

                {/* Toolbar */}
                <div className="px-6 py-3 border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <FileText size={14} className="text-slate-400" />
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">Preview do Ofício</span>
                    </div>
                    {corpoOficio && (
                        <div className="flex gap-2">
                            <button
                                onClick={() => setIsEditing(!isEditing)}
                                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition-all text-[10px] font-bold uppercase ${isEditing ? 'bg-amber-100 text-amber-700 hover:bg-amber-200' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                                    }`}
                            >
                                {isEditing ? <Save size={12} /> : <Edit3 size={12} />}
                                {isEditing ? 'Salvar Edição' : 'Editar Texto'}
                            </button>
                            <button
                                onClick={handleCopy}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 transition-all text-[10px] font-bold uppercase"
                            >
                                {copied ? <CheckCircle size={12} className="text-emerald-500" /> : <Copy size={12} />}
                                {copied ? 'Copiado!' : 'Copiar'}
                            </button>
                            <button
                                onClick={handlePrint}
                                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition-all text-[10px] font-bold uppercase shadow-sm"
                            >
                                <Printer size={12} />
                                Exportar PDF
                            </button>
                        </div>
                    )}
                </div>

                {/* Preview body */}
                <div ref={previewRef} className="flex-1 overflow-y-auto p-10">
                    {!corpoOficio ? (
                        <div className="flex flex-col items-center justify-center h-full text-center p-10">
                            <div className="bg-indigo-50 p-8 rounded-[2.5rem] mb-6 shadow-inner ring-8 ring-slate-50 animate-bounce-slow">
                                <FileText size={64} className="text-indigo-200" />
                            </div>
                            <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">Pronto para Redigir</h3>
                            <p className="text-sm text-slate-500 mt-2 max-w-[280px] leading-relaxed font-medium">
                                Preencha os campos à esquerda e deixe a inteligência artificial formular o texto ideal para seu ofício.
                            </p>
                            <div className="mt-8 flex items-center space-x-2 text-[10px] font-black uppercase tracking-[0.2em] text-indigo-400 bg-indigo-50 px-4 py-2 rounded-full border border-indigo-100">
                                <Sparkles size={12} />
                                <span>Powered by Gemini AI</span>
                            </div>
                        </div>
                    ) : (
                        <div
                            className="w-full max-w-[800px] mx-auto bg-white border border-slate-100 shadow-2xl relative"
                            style={{
                                aspectRatio: '1 / 1.414',
                                backgroundImage: timbreUri ? `url(${timbreUri})` : 'none',
                                backgroundSize: '100% 100%',
                                backgroundRepeat: 'no-repeat',
                                backgroundPosition: 'center',
                                padding: '6cm 1.5cm 4cm 1.5cm'
                            }}
                        >
                            {/* Overlay de Loading do Timbre */}
                            {timbreLoading && (
                                <div className="absolute inset-0 bg-white/50 flex items-center justify-center z-10">
                                    <Loader2 size={32} className="animate-spin text-indigo-500" />
                                </div>
                            )}

                            {!timbreUri && municipalityId && !timbreLoading && (
                                <div className="absolute top-4 left-4 right-4 text-center py-2 bg-amber-50 rounded-xl border border-amber-100 z-10">
                                    <p className="text-[10px] text-amber-600 font-bold flex items-center justify-center gap-1">
                                        <AlertCircle size={12} /> Timbre não carregado para fundo de página
                                    </p>
                                </div>
                            )}

                            {/* Cabeçalho */}
                            <div className="text-right text-sm font-bold text-slate-700 mb-6">
                                <p>Ofício nº {numeroOficio || '___'}/{ano}</p>
                                <p>{muni?.cidade || muni?.nome || '___'} - PB, {dataExtenso}</p>
                            </div>

                            {/* Destinatário */}
                            <div className="text-sm text-slate-700 mb-4 leading-relaxed">
                                <p>Ao Excelentíssimo(a) Senhor(a) <strong>{destinatarioNome || '___'}</strong></p>
                                <p>{destinatarioCargo || '___'}</p>
                                <p>{orgaoDestino || '___'}</p>
                                {enderecoDestino && <p>{enderecoDestino}</p>}
                            </div>

                            {/* Assunto */}
                            <p className="font-black text-xs uppercase tracking-widest text-slate-800 mb-4">
                                Assunto: {assunto || '___'}
                            </p>

                            {/* Saudação + Corpo */}
                            <div className="text-sm text-slate-700 leading-[1.9] text-justify whitespace-pre-wrap mb-8">
                                <p className="mb-4">Senhor(a) {destinatarioCargo?.split(' ')[0] || '___'},</p>

                                {isEditing ? (
                                    <textarea
                                        value={corpoOficio}
                                        onChange={(e) => setCorpoOficio(e.target.value)}
                                        className="w-full min-h-[400px] p-4 bg-slate-50 border-2 border-dashed border-indigo-200 rounded-xl focus:border-indigo-400 focus:outline-none text-slate-700 font-serif leading-[1.9] text-sm resize-none"
                                        autoFocus
                                    />
                                ) : (
                                    <div
                                        className="hover:bg-slate-50 transition-colors cursor-text rounded-lg p-1"
                                        onClick={() => setIsEditing(true)}
                                        title="Clique para editar"
                                    >
                                        {corpoOficio}
                                    </div>
                                )}

                                <p className="mt-6">Atenciosamente,</p>
                            </div>

                            {/* Assinatura */}
                            <div className="text-center mt-12 border-t border-slate-200 pt-6">
                                <p className="font-black text-sm uppercase text-slate-800">{muni?.responsavelNome || 'Prefeito(a)'}</p>
                                <p className="text-xs text-slate-500">Prefeito(a) Constitucional</p>
                            </div>

                            {/* Rodapé */}
                            <div className="mt-12 text-center text-[9px] text-slate-400 italic border-t border-slate-100 pt-4">
                                Documento elaborado por ASSP — Assessoria e Planejamento
                            </div>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default OficioGeneratorPage;
