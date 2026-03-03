/**
 * ProposalParser.ts — Parser local para extrair dados de propostas de PDFs
 * Substitui o Gemini API, usando regex sobre o texto extraído pelo pdf2json.
 * 
 * Formatos suportados:
 * 1. INVESTSUS (Ministério da Saúde / Fundo Nacional de Saúde)
 * 2. TRANSFEREGOV
 */

export interface ParsedProposal {
    proposalNumber: string;
    objeto: string;
    valorTotal: number;
    valorConcedente: number;
    contrapartida: number;
    municipioNome: string;
    sistema: string;
    tipo: string;
    ministerioSecretaria: string;
    dataCadastro: string;
    vinculoOrcamentario: string;
    parlamentar?: string;
    vigenciaInicio?: string;
    vigenciaFim?: string;
    portaria?: string;
}

// ─── Helpers ──────────────────────────────────────────────

/**
 * Converte string de valor monetário brasileiro para número.
 * "1.001.100,00" → 1001100
 * "250.000,00" → 250000
 * "R$ 100.000,00" → 100000
 */
function parseMoneyValue(str: string): number {
    if (!str) return 0;
    const cleaned = str
        .replace(/R\$\s*/g, '')
        .replace(/\./g, '')     // remove separador de milhar
        .replace(',', '.')      // troca vírgula por ponto
        .trim();
    const val = parseFloat(cleaned);
    return isNaN(val) ? 0 : val;
}

/**
 * Extrai o primeiro match de um padrão no texto.
 * Retorna o grupo de captura especificado (default: 1).
 */
function extractFirst(text: string, pattern: RegExp, group: number = 1): string {
    const match = text.match(pattern);
    return match?.[group]?.trim() || '';
}

/**
 * Detecta qual sistema o PDF pertence.
 */
function detectSystem(text: string): 'INVESTSUS' | 'TRANSFEREGOV' | 'DESCONHECIDO' {
    const upper = text.toUpperCase();
    if (upper.includes('TRANSFEREGOV')) return 'TRANSFEREGOV';
    if (upper.includes('MINISTÉRIO DA SAÚDE') || upper.includes('MINISTERIO DA SAUDE') || upper.includes('FUNDO NACIONAL DE SAÚDE') || upper.includes('FUNDO NACIONAL DE SAUDE')) return 'INVESTSUS';
    if (upper.includes('INVESTSUS') || upper.includes('PROPOSTA DE CUSTEIO')) return 'INVESTSUS';
    return 'DESCONHECIDO';
}

/**
 * Detecta vínculo orçamentário a partir de texto.
 */
function detectVinculoFromText(text: string): string {
    const upper = text.toUpperCase();
    if (upper.includes('ATENÇÃO PRIMÁRIA') || upper.includes('ATENCAO PRIMARIA') || upper.includes('CUSTEIO PAP') || upper.includes('PROPOSTA DE CUSTEIO PAP')) return 'PAP';
    if (upper.includes('MÉDIA E ALTA COMPLEXIDADE') || upper.includes('MEDIA E ALTA COMPLEXIDADE') || upper.includes('CUSTEIO MAC') || upper.includes('PROPOSTA DE CUSTEIO MAC')) return 'MAC';
    return 'NENHUM';
}

// ─── INVESTSUS Parser ─────────────────────────────────────

function parseInvestsus(text: string): ParsedProposal {
    // Nº da Proposta — O NÚMERO aparece ANTES do label no PDF extraído:
    // "...12012235000182 CNPJ 63000727661202600 N° da Proposta..."
    let proposalNumber = extractFirst(text, /(\d{14,20})\s+N.{0,3}\s*da\s*Proposta/i);
    if (!proposalNumber) {
        // Tenta formato alternativo: "6300" seguido de dígitos
        proposalNumber = extractFirst(text, /(6300\d{10,16})/);
    }
    if (!proposalNumber) {
        // Tenta após o label (some PDFs might have different layout)
        proposalNumber = extractFirst(text, /N.{0,3}\s*da\s*Proposta[:\s]*(\d[\d.\-\/]+)/i);
    }

    // Município — "cadastrado NOMECIDADE PROPOSTA"
    let municipio = '';
    const munMatch = text.match(/cadastrado\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ\s]+?)\s+PROPOSTA/i);
    if (munMatch) {
        municipio = munMatch[1].trim();
    }
    if (!municipio) {
        // "município de NOME"  
        municipio = extractFirst(text, /munic[ií]pio\s+de\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ\s]+?)[\s,\/\.]/i);
    }

    // Objeto — texto entre "Objeto" e "Composição"
    // O texto pode ter acentos: "CUSTEIO DA MÉDIA E ALTA COMPLEXIDADE À SAÚDE"
    let objeto = extractFirst(text, /Objeto\s+([\s\S]+?)\s+Composi/i);
    if (objeto) {
        // Limpa e pega apenas a primeira frase relevante
        objeto = objeto.replace(/\s+/g, ' ').trim();
        if (objeto.length > 200) objeto = objeto.substring(0, 200).trim();
    }
    if (!objeto) {
        objeto = extractFirst(text, /Objeto\s+(.+?)(?:\s+Número|\s+Valor)/i);
    }

    // Valor da Proposta
    const valorStr = extractFirst(text, /Valor\s+da\s+Proposta:\s*R\$\s*([\d.,]+)/i);
    const valorTotal = parseMoneyValue(valorStr);

    // Vínculo Orçamentário
    const vinculo = detectVinculoFromText(text);

    // Data — "Gerado em DD/MM/YYYY"
    let dataCadastro = extractFirst(text, /Gerado\s+em\s+(\d{2}\/\d{2}\/\d{4})/i);
    if (dataCadastro) {
        // Converte DD/MM/YYYY → YYYY-MM-DD
        const [d, m, y] = dataCadastro.split('/');
        dataCadastro = `${y}-${m}-${d}`;
    } else {
        dataCadastro = new Date().toISOString().split('T')[0];
    }

    // Ministério
    let ministerio = 'Ministério da Saúde';
    if (text.includes('Fundo Nacional de Saúde') || text.includes('Fundo Nacional de Saude')) {
        ministerio = 'Ministério da Saúde / Fundo Nacional de Saúde';
    }

    return {
        proposalNumber: proposalNumber || 'S/N',
        objeto: objeto || 'Objeto não identificado',
        valorTotal,
        valorConcedente: valorTotal, // INVESTSUS geralmente é 100% concedente
        contrapartida: 0,
        municipioNome: municipio || 'Não identificado',
        sistema: 'INVESTSUS',
        tipo: 'Programa',
        ministerioSecretaria: ministerio,
        dataCadastro,
        vinculoOrcamentario: vinculo
    };
}

// ─── TRANSFEREGOV Parser ──────────────────────────────────

function parseTransfergov(text: string): ParsedProposal {
    // Nº / ANO DA PROPOSTA: 000756/2026
    const proposalNumber = extractFirst(text, /N.{1,3}\/?\s*ANO\s*DA\s*PROPOSTA:\s*([0-9\/]+)/i)
        || extractFirst(text, /PROPOSTA:\s*([0-9\/]+)/i);

    // OBJETO: texto até próximo campo reconhecido
    let objeto = extractFirst(text, /OBJETO:\s*(.+?)(?:\s+CARACTERIZA[ÇC]|PÚBLICO|PROBLEMA|$)/is);
    if (objeto) {
        objeto = objeto.replace(/\s+/g, ' ').trim();
        if (objeto.length > 200) objeto = objeto.substring(0, 200).trim();
    }

    // Município — múltiplas estratégias
    let municipio = '';
    // Estratégia 1: "CÓDIGO MUNICÍPIO:" seguido de "nnn - NOME" 
    // Ex: "0442 - ALGODÃO DE JANDAÍRA"
    const codMunMatch = text.match(/C[ÓO]DIGO\s+MUNIC[ÍI]PIO:\s*[\s\S]*?(\d{3,4})\s*-\s*([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ\s]+?)(?:\s+un\b|\s+PB\b|\s+Página)/i);
    if (codMunMatch) {
        municipio = codMunMatch[2].trim();
    }
    if (!municipio) {
        // Estratégia 2: "RAZÃO SOCIAL DO PROPONENTE: ... MUNICIPIO DE NOME"
        const razaoMatch = text.match(/RAZ[ÃA]O\s+SOCIAL[^:]*:\s*MUNICIPIO\s+DE\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ\s]+)/i);
        if (razaoMatch) municipio = razaoMatch[1].trim();
    }
    if (!municipio) {
        // Estratégia 3: "município de NOME" em qualquer lugar do texto
        municipio = extractFirst(text, /munic[ií]pio\s+de\s+([A-ZÁÉÍÓÚÂÊÔÃÕÇ][A-ZÁÉÍÓÚÂÊÔÃÕÇ\s]+?)[\s,\-\.]/i);
    }

    // Valores — No pdf2json, labels vêm antes e R$ valores depois sequencialmente:
    // "VALOR GLOBAL: VALOR DA CONTRAPARTIDA: VALOR DOS REPASSES: ... R$ 1.001.100,00 R$ 1.100,00 R$ 0,00"
    // Extraímos todos os R$ da seção e mapeamos por posição
    let valorTotal = 0;
    let valorConcedente = 0;
    let contrapartida = 0;

    // Tenta pegar da seção de valores (entre DADOS DO EXECUTOR e VIGÊNCIA)
    const valSection = text.match(/VALOR\s+GLOBAL:[\s\S]*?VIG[ÊE]NCIA/i);
    if (valSection) {
        const allValues = [...valSection[0].matchAll(/R\$\s*([\d.,]+)/g)].map(m => parseMoneyValue(m[1]));
        // Ordem: VALOR GLOBAL, CONTRAPARTIDA, BENS E SERVIÇOS, (ano), REPASSE, CONTRAPARTIDA FINANCEIRA
        if (allValues.length >= 1) valorTotal = allValues[0];
        if (allValues.length >= 2) contrapartida = allValues[1];
        // O valor de repasses geralmente é valorTotal - contrapartida
        valorConcedente = valorTotal - contrapartida;
        if (valorConcedente < 0) valorConcedente = valorTotal;
    }

    if (valorTotal === 0) {
        // Fallback: tenta match direto
        const vgStr = extractFirst(text, /R\$\s*([\d.,]+)/i);
        valorTotal = parseMoneyValue(vgStr);
        valorConcedente = valorTotal;
    }

    // Concedente — Ministério
    let ministerio = extractFirst(text, /TRANSFEREGOV\s+(Minist[\s\S]+?)(?:\s+N.{0,3}\s*\/)/i);
    if (!ministerio) {
        ministerio = extractFirst(text, /(Minist[ée]rio\s+d[aoe]\s+[\w\sáéíóúâêôãõçÁÉÍÓÚÂÊÔÃÕÇ]+?)(?:\s+CONCEDENTE|\s+NOME)/i);
    }
    if (!ministerio) ministerio = 'Não identificado';

    // Data — "Relatório emitido em DD/MM/YYYY"
    let dataCadastro = extractFirst(text, /emitido\s+em\s+(\d{2}\/\d{2}\/\d{4})/i);
    if (dataCadastro) {
        const [d, m, y] = dataCadastro.split('/');
        dataCadastro = `${y}-${m}-${d}`;
    } else {
        dataCadastro = new Date().toISOString().split('T')[0];
    }

    const vinculo = detectVinculoFromText(objeto);

    return {
        proposalNumber: proposalNumber || 'S/N',
        objeto: objeto || 'Objeto não identificado',
        valorTotal,
        valorConcedente,
        contrapartida,
        municipioNome: municipio || 'Não identificado',
        sistema: 'Transferegov',
        tipo: 'Convênio',
        ministerioSecretaria: ministerio,
        dataCadastro,
        vinculoOrcamentario: vinculo
    };
}

// ─── Main Parser Entry Point ──────────────────────────────

/**
 * Extrai dados de uma proposta a partir do texto do PDF.
 * Detecta automaticamente se é INVESTSUS ou TRANSFEREGOV.
 * Não usa IA — 100% local, sem chamadas externas.
 */
export function parseProposalFromText(text: string): ParsedProposal {
    const sistema = detectSystem(text);

    console.log(`[Parser] Sistema detectado: ${sistema} (${text.length} chars)`);

    switch (sistema) {
        case 'INVESTSUS':
            return parseInvestsus(text);
        case 'TRANSFEREGOV':
            return parseTransfergov(text);
        default:
            // Tenta ambos e retorna o que extrair mais dados
            const inv = parseInvestsus(text);
            const tgov = parseTransfergov(text);

            // Conta campos preenchidos
            const invScore = Object.values(inv).filter(v => v && v !== 'S/N' && v !== 'Não identificado' && v !== 0 && v !== 'NENHUM').length;
            const tgovScore = Object.values(tgov).filter(v => v && v !== 'S/N' && v !== 'Não identificado' && v !== 0 && v !== 'NENHUM').length;

            console.log(`[Parser] Formato desconhecido — INVESTSUS score: ${invScore}, TRANSFEREGOV score: ${tgovScore}`);

            return invScore >= tgovScore ? inv : tgov;
    }
}
