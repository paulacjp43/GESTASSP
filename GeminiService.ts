// ─────────────────────────────────────────────────────────────
// GeminiService — Extração de dados via backend proxy
// A API key NUNCA sai do servidor
// ─────────────────────────────────────────────────────────────

import { VinculoOrcamentario } from "./types";

export interface ExtractedProposal {
  proposalNumber?: string;
  objeto?: string;
  ministerioSecretaria?: string;
  valorTotal?: number;
  valorConcedente?: number;
  contrapartida?: number;
  municipioNome?: string;
  sistema?: string;
  tipo?: string;
  dataCadastro?: string;
  vinculoOrcamentario?: VinculoOrcamentario;
}

export interface ExtractedAgreement {
  agreementNumber?: string;
  objeto?: string;
  ministerioSecretaria?: string;
  valorTotal?: number;
  valorConcedente?: number;
  contrapartida?: number;
  municipioNome?: string;
  sistema?: string;
  tipo?: string;
  vigenciaInicio?: string;
  vigenciaFim?: string;
  contratoGigov?: string;
  dataFinalClausulaSuspensiva?: string;
  dataAprovacaoProjetoSudema?: string;
  dataPublicacaoEdital?: string;
  empresaGanhadora?: string;
  vigenciaContratoEmpresa?: string;
  situacao?: string;
}

// ── Helpers ──────────────────────────────────────────────────

const BACKEND_URL = '/api/ai/generate';

/** Chama o backend proxy e retorna o texto da resposta */
async function callAI(contents: any[], generationConfig?: any, responseSchema?: any): Promise<string> {
  const response = await fetch(BACKEND_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ contents, generationConfig, responseSchema }),
  });

  if (response.status === 429) {
    const error = new Error('RATE_LIMIT_EXCEEDED');
    (error as any).status = 429;
    throw error;
  }

  if (!response.ok) {
    const data = await response.json().catch(() => ({ error: 'Erro desconhecido' }));
    const err = new Error(data.error || `Erro ${response.status}`);
    (err as any).status = response.status;
    throw err;
  }

  const data = await response.json();
  return data.text || '{}';
}

/** Limpa formatação markdown residual do JSON */
function cleanJson(str: string): string {
  return str
    .replace(/```json/g, '')
    .replace(/```/g, '')
    .trim();
}

// ── Schema reutilizável para Proposal ────────────────────────
const proposalResponseSchema = {
  type: 'OBJECT',
  properties: {
    proposalNumber: { type: 'STRING' },
    objeto: { type: 'STRING' },
    ministerioSecretaria: { type: 'STRING' },
    valorTotal: { type: 'NUMBER' },
    valorConcedente: { type: 'NUMBER' },
    contrapartida: { type: 'NUMBER' },
    municipioNome: { type: 'STRING' },
    sistema: { type: 'STRING' },
    tipo: { type: 'STRING' },
    dataCadastro: { type: 'STRING' },
    vinculoOrcamentario: { type: 'STRING' },
  },
};

// ── Schema reutilizável para Agreement ───────────────────────
const agreementResponseSchema = {
  type: 'ARRAY',
  items: {
    type: 'OBJECT',
    properties: {
      agreementNumber: { type: 'STRING' },
      objeto: { type: 'STRING' },
      ministerioSecretaria: { type: 'STRING' },
      valorTotal: { type: 'NUMBER' },
      valorConcedente: { type: 'NUMBER' },
      contrapartida: { type: 'NUMBER' },
      municipioNome: { type: 'STRING' },
      sistema: { type: 'STRING' },
      tipo: { type: 'STRING' },
      vigenciaInicio: { type: 'STRING' },
      vigenciaFim: { type: 'STRING' },
      contratoGigov: { type: 'STRING' },
      dataFinalClausulaSuspensiva: { type: 'STRING' },
      dataAprovacaoProjetoSudema: { type: 'STRING' },
      dataPublicacaoEdital: { type: 'STRING' },
      empresaGanhadora: { type: 'STRING' },
      vigenciaContratoEmpresa: { type: 'STRING' },
      situacao: { type: 'STRING' },
    },
  },
};

// ── Funções Públicas ─────────────────────────────────────────

/**
 * Extrai dados estruturados de texto OCR de proposta governamental.
 */
export const extractProposalData = async (
  ocrText: string
): Promise<ExtractedProposal> => {
  try {
    const contents = [{
      role: 'user',
      parts: [{
        text: `Extraia as informações desta proposta governamental para um formato JSON estruturado.
        Texto do documento:
        ${ocrText}
        
        Regras de Mapeamento:
        - Se encontrar "TRANSFEREGOV", sistema é "Transferegov".
        - Se encontrar "Ministério da Saúde", sistema é "INVESTSUS".
        - Identifique o Município.
        - O Valor deve ser um número puro.
        - Se for "Emenda", "Programa", etc., mapeie o Tipo.
        - Se o objeto for "CUSTEIO DA ATENÇÃO PRIMÁRIA À SAÚDE", vinculoOrcamentario é "PAP".
        - Se o objeto for "CUSTEIO DA MÉDIA E ALTA COMPLEXIDADE À SAÚDE", vinculoOrcamentario é "MAC".`,
      }],
    }];

    const text = await callAI(contents, {
      responseMimeType: 'application/json',
      responseSchema: proposalResponseSchema,
    });

    return JSON.parse(cleanJson(text)) as ExtractedProposal;
  } catch (e) {
    console.error('Erro ao parsear resposta da IA', e);
    return {};
  }
};

/**
 * Extração multimodal (PDF/Imagem em Base64) de proposta governamental.
 * Inclui retry automático com backoff exponencial para erros 429.
 */
export const extractProposalDataFromBase64 = async (
  base64Data: string,
  mimeType: string
): Promise<ExtractedProposal> => {
  const MAX_RETRIES = 3;
  const BASE_DELAY_MS = 10000;

  const prompt = `Analise este documento (PDF/Imagem) de uma proposta governamental.
  Identifique se é do "Ministério da Saúde" (InvestSUS) ou "Transferegov" e extraia os dados com precisão.

  Regras de Extração Específicas:
  
  1. **MODELO 1: INVESTSUS (Ministério da Saúde - Fundo Nacional de Saúde)**
     - Procure por: "Nº da Proposta" (ex: 63000.731968/2026-00 ou números longos).
     - Procure por: "Objeto" (ex: CUSTEIO DA MÉDIA E ALTA COMPLEXIDADE À SAÚDE).
     - Procure por: "Valor da Proposta" ou "Valor" (converta R$ 1.000.000,00 para number 1000000).
     - Município: Geralmente está em "Beneficiário" ou "Dados do Plano de Trabalho".
     - Sistema: "INVESTSUS". Tipo: "Programa" (padrão).

  2. **MODELO 2: TRANSFEREGOV**
     - Procure por: "Nº / ANO DA PROPOSTA" (ex: 000819/2026).
     - Procure por: "OBJETO".
     - Procure por: "MUNICÍPIO" ou "O município de [Cidade]...".
     - Sistema: "Transferegov".
  
  Regras Gerais:
  - O Valor deve ser um número puro (float).
  - Data Cadastro: Tente achar uma data no cabeçalho ou rodapé.
  - Se o objeto for "CUSTEIO DA ATENÇÃO PRIMÁRIA À SAÚDE", vinculoOrcamentario é "PAP".
  - Se o objeto for "CUSTEIO DA MÉDIA E ALTA COMPLEXIDADE À SAÚDE", vinculoOrcamentario é "MAC".`;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const contents = [{
        role: 'user',
        parts: [
          { text: prompt },
          { inlineData: { mimeType, data: base64Data } },
        ],
      }];

      const text = await callAI(contents, {
        responseMimeType: 'application/json',
        responseSchema: proposalResponseSchema,
      });

      return JSON.parse(cleanJson(text)) as ExtractedProposal;
    } catch (e: any) {
      console.error(`Tentativa ${attempt + 1}/${MAX_RETRIES} falhou:`, e.message || e);

      const is429 = e.status === 429 || e.message?.includes('429');

      if (is429 && attempt < MAX_RETRIES - 1) {
        const waitTime = BASE_DELAY_MS * Math.pow(2, attempt);
        console.log(`⏳ Erro 429 - Aguardando ${waitTime / 1000}s...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        continue;
      }

      if (is429) {
        return {
          objeto: '⚠️ ERRO: Limite de Cota (429). Aguarde 1 minuto.',
          proposalNumber: 'ERRO-429',
          municipioNome: 'Cota Excedida',
        };
      }

      if (e.status === 404) {
        return {
          objeto: '⚠️ ERRO: Modelo não encontrado (404).',
          proposalNumber: 'ERRO-404',
          municipioNome: 'Modelo Inválido',
        };
      }

      return {};
    }
  }

  return {};
};

/**
 * Extração TEXT-ONLY de proposta governamental.
 * Recebe o texto já extraído do PDF (via pdf2json no backend).
 * Usa chamada text-only do Gemini (consome MUITO MENOS cota que multimodal).
 * Inclui retry automático com backoff exponencial para erros 429.
 */
export const extractProposalDataFromText = async (
  pdfText: string
): Promise<ExtractedProposal> => {
  if (!pdfText || pdfText.trim().length < 20) {
    console.error('Texto do PDF muito curto ou vazio:', pdfText?.length);
    return { objeto: '⚠️ PDF sem texto legível' };
  }

  const MAX_RETRIES = 4;
  const BASE_DELAY_MS = 15000;

  for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
    try {
      const contents = [{
        role: 'user',
        parts: [{
          text: `Analise o texto abaixo, extraído de um documento PDF de uma proposta governamental brasileira.
Identifique se é do "Ministério da Saúde" (InvestSUS) ou "Transferegov" e extraia os dados com precisão.

Regras de Extração:

1. **INVESTSUS (Ministério da Saúde / Fundo Nacional de Saúde)**
   - "Nº da Proposta" (ex: 63000.731968/2026-00)
   - "Objeto" (ex: CUSTEIO DA MÉDIA E ALTA COMPLEXIDADE)
   - "Valor da Proposta" (converta R$ 1.000.000,00 → 1000000)
   - Município: em "Beneficiário" ou "Dados do Plano de Trabalho"
   - Sistema: "INVESTSUS", Tipo: "Programa"

2. **TRANSFEREGOV**
   - "Nº / ANO DA PROPOSTA" (ex: 000819/2026)
   - "OBJETO"
   - "MUNICÍPIO"
   - Sistema: "Transferegov"

Regras Gerais:
- Valor = número puro (float), sem R$
- Se objeto contém "ATENÇÃO PRIMÁRIA", vinculoOrcamentario = "PAP"
- Se objeto contém "MÉDIA E ALTA COMPLEXIDADE", vinculoOrcamentario = "MAC"

Retorne um JSON com os campos: proposalNumber, objeto, valorTotal, valorConcedente, contrapartida, municipioNome, sistema, tipo, ministerioSecretaria, dataCadastro, vinculoOrcamentario.

TEXTO DO DOCUMENTO:
---
${pdfText.substring(0, 8000)}
---`,
        }],
      }];

      const text = await callAI(contents);
      return JSON.parse(cleanJson(text)) as ExtractedProposal;
    } catch (e: any) {
      const is429 = e.status === 429 || e.message?.includes('429') || e.message?.includes('quota');
      console.error(`Tentativa ${attempt + 1}/${MAX_RETRIES} falhou:`, e.message || e);

      if (is429 && attempt < MAX_RETRIES - 1) {
        const waitTime = BASE_DELAY_MS * (attempt + 1);
        console.warn(`⚠️ Rate limit 429. Aguardando ${waitTime / 1000}s...`);
        await new Promise(resolve => setTimeout(resolve, waitTime));
        continue;
      }

      if (is429) {
        throw new Error('RATE_LIMIT_429');
      }

      return {};
    }
  }

  return {};
};

/**
 * Extrai MÚLTIPLOS convênios de uma planilha CSV/Excel.
 */
export const extractAgreementData = async (
  text: string,
  filename?: string,
  sheetName?: string
): Promise<ExtractedAgreement[]> => {
  console.log('extractAgreementData: Started');

  try {
    const fileContext = filename ? `Nome do arquivo de origem: "${filename}"` : '';
    const sheetContext = sheetName ? `Nome da aba/planilha: "${sheetName}"` : '';

    const contents = [{
      role: 'user',
      parts: [{
        text: `Você é um assistente especializado em ler planilhas de convênios governamentais (Caixa/Transferegov).
         O texto abaixo é um CSV/Excel bruto contendo MÚLTIPLOS convênios (um por linha).
         
         ${fileContext}
         ${sheetContext}

         Use o nome do arquivo para inferir o Município se não estiver claro nos dados.
         Use o nome da aba para inferir o sistema/tipo:
         - "Convênios_Caixa_Transferegov" → sistema "Transferegov", tipo "Programa" ou "Emenda"
         - "Emendas Especiais Federais" → sistema "Transferegov", tipo "Emenda Especial"
         - "Convênios com o Estado" → sistema "Estadual", esfera "Estadual"
         - "Emendas Especiais Estado" → sistema "Estadual", tipo "Emenda Especial"
         - "FNDE-SIMEC" → sistema "FNDE/SIMEC"
         - "INVESTSUS" ou "FNS" → sistema "INVESTSUS"

         Texto extraído:
         """
         ${text}
         """
         
         Regras de Extração:
         1. CADA LINHA de dados (não cabeçalhos) é um convênio separado. Extraia TODOS.
         2. Ignore linhas de cabeçalho e linhas vazias.
         3. Mapeie "OBJETO", "SITUAÇÃO" e datas de cada linha.
         4. Datas devem estar no formato YYYY-MM-DD.
         5. Se um campo estiver vazio ou com "-", retorne string vazia "".
         6. Retorne um ARRAY JSON com todos os convênios encontrados.`,
      }],
    }];

    console.log('Calling backend AI proxy for sheet:', sheetName || 'unknown');

    const text_resp = await callAI(contents, {
      responseMimeType: 'application/json',
      responseSchema: agreementResponseSchema,
    });

    const parsed = JSON.parse(cleanJson(text_resp).replace(/^[^[{]*/, '').replace(/[^}\]]*$/, '') || '[]');
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch (e) {
    console.error('Erro ao parsear resposta da IA', e);
    return [];
  }
};
