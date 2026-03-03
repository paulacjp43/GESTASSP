/**
 * Direct spreadsheet row parser for agreement files from Google Drive.
 * Uses XLSX sheet_to_json with header:1 (raw arrays) to handle title rows correctly.
 */
import * as XLSX from 'xlsx';

export interface ParsedAgreement {
    proposalNumber: string;
    dataAssinatura: string;
    agreementNumber: string;
    opCaixa: string;
    objeto: string;
    vigenciaConvenio: string;          // ✅ substituiu vigenciaInicio + vigenciaFim
    dataClausulaSuspensiva: string;
    vencSuspensivaDias: string;
    dataAprovacaoProjetoSudema: string;
    dataPublicacaoEdital: string;
    empresaGanhadora: string;
    vigenciaContratoEmpresa: string;
    situacao: string;
    valorRepasse: number;
    parlamentar: string;
    ministerio: string;
    municipioNome: string;
    sistema: string;
    tipo: string;
    sudema: string;
    diasVigencia: string;
}

// ── Datas ISO (para cálculo de prazos em Alertas) ───────────
function parseDate(value: any): string {
    if (value === null || value === undefined || value === '' || value === '-') return '';

    if (typeof value === 'number' && value > 10000) {
        try {
            const date = new Date((value - 25569) * 86400 * 1000);
            if (!isNaN(date.getTime())) {
                return date.toISOString().split('T')[0]; // aaaa-mm-dd
            }
        } catch { /* ignore */ }
    }

    const str = String(value).trim();
    if (!str) return '';

    // d/m/aaaa ou dd/mm/aaaa → ISO
    const slashMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})$/);
    if (slashMatch) {
        const [, d, m, y] = slashMatch;
        const year = y.length === 2 ? (parseInt(y) > 50 ? `19${y}` : `20${y}`) : y;
        return `${year}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
    }

    return str;
}

// ── Vigência em formato brasileiro dd/mm/aaaa ────────────────
function parseVigencia(value: any): string {
    if (value === null || value === undefined || value === '' || value === '-') return '';

    // Número serial do Excel (ex: 46482 → 01/04/2026)
    if (typeof value === 'number' && value > 10000) {
        try {
            const date = new Date((value - 25569) * 86400 * 1000);
            if (!isNaN(date.getTime())) {
                const day = String(date.getUTCDate()).padStart(2, '0');
                const month = String(date.getUTCMonth() + 1).padStart(2, '0');
                const year = date.getUTCFullYear();
                return `${day}/${month}/${year}`;
            }
        } catch { /* ignore */ }
    }

    const str = String(value).trim();
    if (!str) return '';

    // Já está em dd/mm/aaaa → retorna como está
    if (/^\d{2}\/\d{2}\/\d{4}$/.test(str)) return str;

    // d/m/aaaa ou d/mm/aaaa → normaliza com zero à esquerda
    const slashMatch = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (slashMatch) {
        const [, d, m, y] = slashMatch;
        return `${d.padStart(2, '0')}/${m.padStart(2, '0')}/${y}`;
    }

    // ISO aaaa-mm-dd → converte para dd/mm/aaaa
    const isoMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
        const [, y, m, d] = isoMatch;
        return `${d}/${m}/${y}`;
    }

    // Texto livre (ex: "Período de Execução: 36 meses...") → retorna truncado
    return str;
}

function parseNumber(value: any): number {
    if (typeof value === 'number') return value;
    if (!value) return 0;
    const str = String(value).replace(/[^\d.,]/g, '').replace(',', '.');
    const num = parseFloat(str);
    return isNaN(num) ? 0 : num;
}

function inferMunicipioFromFilename(filename: string): string {
    const noExt = filename.replace(/\.(xlsx|xls|csv)$/i, '');
    const parts = noExt.split('_');

    if (parts.length >= 4) return parts.slice(3).join('_').trim();
    if (parts.length >= 2) return parts[parts.length - 1].trim();
    return noExt.trim();
}

export function inferFromSheetName(sheetName: string): { sistema: string; tipo: string; esfera: string } {
    const lower = sheetName.toLowerCase();

    if (lower.includes('caixa') || lower.includes('transferegov'))
        return { sistema: 'Transferegov', tipo: 'Programa', esfera: 'Federal' };

    if (lower.includes('emendas especiais') && lower.includes('estado'))
        return { sistema: 'Estadual', tipo: 'Emenda Especial', esfera: 'Estadual' };

    if (lower.includes('emendas especiais'))
        return { sistema: 'Transferegov', tipo: 'Emenda Especial', esfera: 'Federal' };

    if (lower.includes('estado') || lower.includes('estadual'))
        return { sistema: 'Estadual', tipo: 'Programa', esfera: 'Estadual' };

    if (lower.includes('fnde') || lower.includes('simec'))
        return { sistema: 'FNDE/SIMEC', tipo: 'Programa', esfera: 'Federal' };

    if (lower.includes('investsus') || lower.includes('fns'))
        return { sistema: 'INVESTSUS', tipo: 'Programa', esfera: 'Federal' };

    return { sistema: 'Transferegov', tipo: 'Programa', esfera: 'Federal' };
}

function isHeaderRow(cells: string[]): boolean {
    const joined = cells.join(' ').toUpperCase();
    const headerKeywords = ['PROPOSTA', 'CONVÊNIO', 'OBJETO', 'SITUAÇÃO', 'PLANO DE AÇÃO', 'VALOR', 'REPASSE'];
    let matchCount = 0;
    for (const kw of headerKeywords) {
        if (joined.includes(kw)) matchCount++;
    }
    return matchCount >= 2;
}

function findCol(headerMap: Map<string, number>, row: any[], ...candidates: string[]): any {
    for (const candidate of candidates) {
        const upper = candidate.toUpperCase();
        for (const [header, idx] of headerMap) {
            if (header.toUpperCase().includes(upper)) {
                return row[idx] ?? '';
            }
        }
    }
    return '';
}

export function parseAgreementsFromSheet(
    worksheet: XLSX.WorkSheet,
    filename: string,
    sheetName: string
): ParsedAgreement[] {
    const rawRows: any[][] = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: '' });

    if (rawRows.length < 2) return [];

    let headerIdx = -1;
    for (let i = 0; i < Math.min(rawRows.length, 5); i++) {
        const cells = rawRows[i].map((c: any) => String(c));
        if (isHeaderRow(cells)) { headerIdx = i; break; }
    }

    if (headerIdx === -1) {
        console.log(`No header row found in sheet "${sheetName}"`);
        return [];
    }

    const headers = rawRows[headerIdx].map((c: any) => String(c).trim());
    const headerMap = new Map<string, number>();
    headers.forEach((h: string, i: number) => { if (h) headerMap.set(h, i); });

    // 🔍 Confirma nomes das colunas no console
    console.log(`Sheet "${sheetName}" headers:`, Array.from(headerMap.keys()));

    const municipio = inferMunicipioFromFilename(filename);
    const { sistema, tipo } = inferFromSheetName(sheetName);
    const results: ParsedAgreement[] = [];

    for (let i = headerIdx + 1; i < rawRows.length; i++) {
        const row = rawRows[i];
        if (!row || row.length === 0) continue;

        const hasData = row.some((cell: any) => cell !== '' && cell !== null && cell !== undefined);
        if (!hasData) continue;

        const proposta = String(findCol(headerMap, row, 'PROPOSTA', 'PLANO DE AÇÃO') || '');
        const convenio = String(findCol(headerMap, row, 'CONVÊNIO', 'CONVENIO', 'TERMO') || '');
        const objeto = String(findCol(headerMap, row, 'OBJETO', 'OBRA') || '');
        const situacao = String(findCol(headerMap, row, 'SITUAÇÃO', 'SITUACAO') || '');

        if (!proposta && !convenio && !objeto) continue;

        const valorRepasse = parseNumber(findCol(headerMap, row, 'VALOR DO REPASSE', 'VALOR'));
        const parlamentar = String(findCol(headerMap, row, 'PARLAMENTAR', 'PALARMENTAR') || '');
        const ministerio = String(findCol(headerMap, row, 'MINISTÉRIO', 'MINISTERIO', 'SECRETARIA') || '');

        // Lê o valor bruto da célula de vigência
        const vigenciaRaw = findCol(
            headerMap, row,
            'VIGÊNCIA DO CONVÊNIO',
            'DATA VIGÊNCIA',
            'DATA VIGENCIA',
            'VIGÊNCIA',
            'VIGENCIA',
            'VENC. VIGÊNCIA',
            'FIM VIGÊNCIA',
            'DATA FIM'
        );

        results.push({
            proposalNumber: proposta,
            dataAssinatura: parseDate(findCol(headerMap, row, 'DATA ASSINATURA', 'ASSINATURA')),
            agreementNumber: convenio || proposta,
            opCaixa: String(findCol(headerMap, row,
                'Nº Contrato GIGOV', 'CONTRATO GIGOV', 'GIGOV', 'OP. CAIXA', 'OP CAIXA'
            ) || ''),
            objeto,

            // ✅ Vigência em dd/mm/aaaa
            vigenciaConvenio: parseVigencia(vigenciaRaw),

            // ✅ Suspensiva em ISO (aaaa-mm-dd) para cálculo de dias em Alertas
            dataClausulaSuspensiva: parseDate(findCol(headerMap, row,
                'DATA SUSPENSIVA', 'SUSPENSIVA', 'CLÁUSULA SUSPENSIVA', 'CLAUSULA SUSPENSIVA'
            )),

            vencSuspensivaDias: String(findCol(headerMap, row,
                'VENC. SUSPENSIVA (DIAS)', 'VENC. SUSPENSIVA'
            ) || ''),

            dataAprovacaoProjetoSudema: parseDate(findCol(headerMap, row,
                'DATA APROVAÇÃO DO PROJETO', 'APROVAÇÃO DO PROJETO', 'DATA APROVAÇÃO'
            )),

            dataPublicacaoEdital: parseDate(findCol(headerMap, row,
                'DATA DA PUBLICAÇÃO DO EDITAL', 'PUBLICAÇÃO DO EDITAL', 'EDITAL'
            )),

            empresaGanhadora: String(findCol(headerMap, row, 'EMPRESA GANHADORA', 'EMPRESA') || ''),

            vigenciaContratoEmpresa: String(findCol(headerMap, row,
                'VIGÊNCIA DO CONTRATO COM A EMPRESA',
                'VIGÊNCIA DO CONTRATO',
                'CONTRATO COM A EMPRESA'
            ) || ''),

            situacao,
            valorRepasse,
            parlamentar,
            ministerio,
            municipioNome: municipio,
            sistema,
            tipo,
            sudema: String(findCol(headerMap, row, 'SUDEMA') || ''),
            diasVigencia: String(findCol(headerMap, row, 'VENC. VIGÊNCIA (DIAS)', 'DIAS VIGÊNCIA') || ''),
        });
    }

    console.log(`Parsed ${results.length} agreements from "${sheetName}"`);
    return results;
}
