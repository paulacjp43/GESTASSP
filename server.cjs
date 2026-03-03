
const express = require('express');
const cors = require('cors');
const { google } = require('googleapis');
const { createClient } = require('@supabase/supabase-js');

const app = express();
const PORT = 3001;

// ─── Diagnóstico de variáveis ────────────────────────────────────────────────
console.log('=== DIAGNÓSTICO DE VARIÁVEIS ===');
console.log('SUPABASE_URL    :', process.env.VITE_SUPABASE_URL ? '✅' : '❌ FALTANDO');
console.log('SUPABASE_KEY    :', process.env.VITE_SUPABASE_ANON_KEY ? '✅' : '❌ FALTANDO');
console.log('GOOGLE_CLIENT_ID:', process.env.GOOGLE_CLIENT_ID ? '✅' : '❌ FALTANDO');
console.log('GOOGLE_SECRET   :', process.env.GOOGLE_CLIENT_SECRET ? '✅' : '❌ FALTANDO');
console.log('================================');

// ─── Validação obrigatória ───────────────────────────────────────────────────
if (!process.env.VITE_SUPABASE_URL || !process.env.VITE_SUPABASE_ANON_KEY) {
    console.error('❌ ERRO FATAL: Variáveis do Supabase não encontradas. Verifique o .env.local');
    process.exit(1);
}

if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
    console.error('❌ ERRO FATAL: Variáveis do Google não encontradas. Verifique o .env.local');
    process.exit(1);
}

// ─── Middleware ──────────────────────────────────────────────────────────────
app.use(cors());
app.use(express.json());

// ─── Clientes ────────────────────────────────────────────────────────────────
const supabase = createClient(
    process.env.VITE_SUPABASE_URL,
    process.env.VITE_SUPABASE_ANON_KEY
);

const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    'http://localhost:3001/api/auth/google/callback'
);

// ─── Helper: carregar tokens do Supabase ─────────────────────────────────────
async function loadTokens() {
    const { data, error } = await supabase
        .from('google_tokens')
        .select('*')
        .eq('id', 'system_drive_token')
        .single();

    if (error || !data) throw new Error('Token não encontrado. Conecte o Google Drive primeiro.');

    oauth2Client.setCredentials({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expiry_date: data.expiry_date
    });

    // Auto-atualiza token expirado no banco
    oauth2Client.removeAllListeners('tokens');
    oauth2Client.on('tokens', async (tokens) => {
        console.log('[AUTH] Token renovado, atualizando banco...');
        await supabase.from('google_tokens').upsert({
            id: 'system_drive_token',
            access_token: tokens.access_token,
            expiry_date: tokens.expiry_date,
            updated_at: new Date().toISOString(),
            ...(tokens.refresh_token && { refresh_token: tokens.refresh_token })
        });
    });

    return google.drive({ version: 'v3', auth: oauth2Client });
}

// ─── Rotas ────────────────────────────────────────────────────────────────────

// 1. Health Check
app.get('/api/pdf/health', (req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
});

// 2. Gerar URL de autenticação Google
app.get('/api/auth/google', (req, res) => {
    const url = oauth2Client.generateAuthUrl({
        access_type: 'offline',
        prompt: 'consent',
        scope: [
            'https://www.googleapis.com/auth/drive',
            'https://www.googleapis.com/auth/documents',
            'https://www.googleapis.com/auth/userinfo.profile',
            'https://www.googleapis.com/auth/userinfo.email'
        ]
    });
    res.json({ url });
});

// 2.1 Limpar tokens (Forçar logout/re-autenticação)
app.post('/api/auth/clear', async (req, res) => {
    try {
        // 1. Limpar do Supabase
        await supabase
            .from('google_tokens')
            .delete()
            .eq('id', 'system_drive_token');

        // 2. Limpar arquivo local (se existir)
        const TOKEN_PATH = 'google_tokens.json'; // Ajuste se o nome for diferente
        const fs = require('fs');
        if (fs.existsSync(TOKEN_PATH)) {
            fs.unlinkSync(TOKEN_PATH);
        }

        console.log('[AUTH] Tokens removidos do Banco e Local.');
        res.json({ success: true, message: 'Conexão removida. Por favor, re-autentique.' });
    } catch (err) {
        console.error('[AUTH] Erro ao limpar tokens:', err);
        res.status(500).json({ error: 'Falha ao remover tokens' });
    }
});

// 3. Callback OAuth
app.get('/api/auth/google/callback', async (req, res) => {
    const { code } = req.query;
    if (!code) return res.status(400).send('Código não encontrado');

    try {
        const { tokens } = await oauth2Client.getToken(code);
        oauth2Client.setCredentials(tokens);

        const { error } = await supabase.from('google_tokens').upsert({
            id: 'system_drive_token',
            access_token: tokens.access_token,
            refresh_token: tokens.refresh_token,
            expiry_date: tokens.expiry_date,
            updated_at: new Date().toISOString()
        });

        if (error) {
            console.error('[AUTH] Erro ao salvar tokens no Supabase:', error);
            return res.status(500).send('Erro ao salvar tokens no banco de dados');
        }

        console.log('[AUTH] ✅ Tokens salvos com sucesso!');
        res.redirect('http://localhost:3000/#/agreements?status=success');
    } catch (err) {
        console.error('[AUTH] Erro ao trocar código por token:', err.message);
        res.status(500).send('Falha na autenticação');
    }
});

// 4. Listar arquivos do Drive
app.get('/api/drive/list', async (req, res) => {
    try {
        const drive = await loadTokens();
        const folderId = req.query.folderId || '1GO9p_8QF3Ww0b3JFB-mCC4bOQQRprglg';

        const query = req.query.q
            ? req.query.q
            : `trashed = false and '${folderId}' in parents and (mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' or mimeType = 'application/vnd.google-apps.spreadsheet')`;

        const result = await drive.files.list({
            pageSize: 50,
            fields: 'nextPageToken, files(id, name, mimeType)',
            q: query
        });

        res.json(result.data.files);
    } catch (err) {
        console.error('[DRIVE] Erro ao listar arquivos:', err.message);
        const status = err.message.includes('Token') ? 401 : 500;
        res.status(status).json({ error: err.message });
    }
});

// 5. Download de arquivo do Drive
app.get('/api/drive/download/:fileId', async (req, res) => {
    try {
        const { fileId } = req.params;
        const { mimeType } = req.query;
        const drive = await loadTokens();

        let response;
        if (mimeType === 'application/vnd.google-apps.spreadsheet') {
            console.log(`[DRIVE] Exportando Google Sheet ${fileId}...`);
            response = await drive.files.export(
                { fileId, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
                { responseType: 'stream' }
            );
        } else {
            console.log(`[DRIVE] Baixando arquivo ${fileId}...`);
            response = await drive.files.get(
                { fileId, alt: 'media' },
                { responseType: 'stream' }
            );
        }

        response.data.pipe(res);
    } catch (err) {
        console.error('[DRIVE] Erro no download:', err.message);
        const status = err.message.includes('Token') ? 401 : 500;
        res.status(status).json({ error: err.message });
    }
});

// 6. Extração de texto de PDF
app.get('/api/pdf/extract-text/:fileId', async (req, res) => {
    try {
        const { fileId } = req.params;
        const drive = await loadTokens();

        console.log(`[PDF] Baixando arquivo ${fileId}...`);
        const response = await drive.files.get(
            { fileId, alt: 'media' },
            { responseType: 'arraybuffer' }
        );

        const buffer = Buffer.from(response.data);
        console.log(`[PDF] Arquivo baixado: ${buffer.length} bytes`);

        const PDFParser = require('pdf2json');
        const pdfParser = new PDFParser();

        const pdfResult = await new Promise((resolve, reject) => {
            pdfParser.on('pdfParser_dataReady', (pdfData) => {
                let fullText = '';
                if (pdfData?.Pages) {
                    for (const page of pdfData.Pages) {
                        for (const textItem of (page.Texts || [])) {
                            for (const run of (textItem.R || [])) {
                                fullText += decodeURIComponent(run.T) + ' ';
                            }
                        }
                        fullText += '\n';
                    }
                }
                resolve({ text: fullText.trim(), pages: pdfData?.Pages?.length || 0 });
            });

            pdfParser.on('pdfParser_dataError', (errData) => {
                reject(new Error(errData.parserError || 'Erro ao processar PDF'));
            });

            pdfParser.parseBuffer(buffer);
        });

        console.log(`[PDF] ✅ Texto extraído: ${pdfResult.text.length} chars, ${pdfResult.pages} páginas`);
        res.json({ text: pdfResult.text, pages: pdfResult.pages, info: {} });

    } catch (err) {
        console.error('[PDF] Erro:', err.message);
        const status = err.message.includes('Token') ? 401 : 500;
        res.status(status).json({ error: err.message });
    }
});

// 7. Debug: inspecionar conteúdo dos arquivos
app.get('/api/debug/file-content', async (req, res) => {
    try {
        const drive = await loadTokens();
        const folderId = '1GO9p_8QF3Ww0b3JFB-mCC4bOQQRprglg';

        const listResult = await drive.files.list({
            pageSize: 10,
            fields: 'files(id, name, mimeType, size)',
            q: `trashed = false and '${folderId}' in parents`
        });

        const files = listResult.data.files || [];
        const XLSX = require('xlsx');
        const results = [];

        for (const file of files) {
            try {
                let response;
                if (file.mimeType === 'application/vnd.google-apps.spreadsheet') {
                    response = await drive.files.export(
                        { fileId: file.id, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
                        { responseType: 'arraybuffer' }
                    );
                } else {
                    response = await drive.files.get(
                        { fileId: file.id, alt: 'media' },
                        { responseType: 'arraybuffer' }
                    );
                }

                const buffer = Buffer.from(response.data);
                const workbook = XLSX.read(buffer, { type: 'buffer' });
                const sheetsData = {};

                for (const sName of workbook.SheetNames) {
                    const jsonRows = XLSX.utils.sheet_to_json(workbook.Sheets[sName], { defval: '' });
                    sheetsData[sName] = {
                        rowCount: jsonRows.length,
                        firstRowKeys: jsonRows[0] ? Object.keys(jsonRows[0]) : [],
                        firstRow: jsonRows[0] || null,
                        secondRow: jsonRows[1] || null
                    };
                }

                results.push({ name: file.name, mimeType: file.mimeType, sheetNames: workbook.SheetNames, sheets: sheetsData });
            } catch (fileErr) {
                results.push({ name: file.name, error: fileErr.message });
            }
        }

        res.json({ files: results });
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// 9. Geração de Ofício (Novo - Portado de server.ts)
app.post('/api/oficios/generate', async (req, res) => {
    let drive;
    try {
        console.log('[OFICIO] 🚀 Iniciando processo de geração...');
        drive = await loadTokens();
        const docs = google.docs({ version: 'v1', auth: oauth2Client });
        const data = req.body;

        const TEMPLATE_DOC_ID = process.env.TEMPLATE_DOC_ID || '1grdW2FZR56Kz_cvFHXBwK3l66P52ovqp';
        const FOLDER_TIMBRES_ID = process.env.FOLDER_TIMBRES_ID || '1utit-7RJw4TQPOek_UOvfn32TNKkpRwp';
        const FOLDER_OUTPUT_ID = process.env.FOLDER_OUTPUT_ID || '1QaqdKruTwP93BcNmku3paiShYQoNmYdH';

        // A. Copiar o template
        console.log(`[OFICIO] 1/5 Copiando template ${TEMPLATE_DOC_ID}...`);
        const copyResponse = await drive.files.copy({
            fileId: TEMPLATE_DOC_ID,
            supportsAllDrives: true,
            requestBody: {
                name: `Oficio_${data.numero_oficio}_${data.cidade_prefeitura}_${data.ano}`,
            },
        });

        const newDocId = copyResponse.data.id;
        if (!newDocId) throw new Error('Falha ao criar cópia do document (ID não retornado)');
        console.log(`[OFICIO] Copia criada: ${newDocId}`);

        // B. Preparar substituições
        const tagsObrigatorias = [
            'corpo_texto_ia', 'assunto_oficio', 'cidade_prefeitura', 'nome_prefeito',
            'nome_destinatario', 'cargo_destinatario', 'orgao_destino', 'endereco_destino',
            'numero_oficio', 'ano', 'data_extenso', 'cargo_destinatario_curto'
        ];

        const requests = tagsObrigatorias.map(tag => ({
            replaceAllText: {
                containsText: { text: `{{${tag}}}`, matchCase: true },
                replaceText: String(data[tag] || ''),
            },
        }));

        // Adicionar timbres se houver pasta
        if (FOLDER_TIMBRES_ID) {
            const nomeTimbre = `Timbre_${data.cidade_prefeitura}.png`;
            const timberSearch = await drive.files.list({
                q: `'${FOLDER_TIMBRES_ID}' in parents and name = '${nomeTimbre}' and trashed = false`,
                fields: 'files(id, name)',
            });

            if (timberSearch.data.files && timberSearch.data.files.length > 0) {
                requests.push({
                    replaceAllText: {
                        containsText: { text: '{{imagem_timbre}}', matchCase: true },
                        replaceText: `[TIMBRE: ${timberSearch.data.files[0].name}]`,
                    }
                });
            }
        }

        console.log(`[OFICIO] 2/5 Atualizando tags no documento...`);
        await docs.documents.batchUpdate({
            documentId: newDocId,
            requestBody: { requests },
        });

        // D. Exportar para PDF
        console.log(`[OFICIO] 3/5 Exportando para PDF...`);
        const pdfResponse = await drive.files.export(
            { fileId: newDocId, mimeType: 'application/pdf' },
            { responseType: 'stream' }
        );

        // E. Salvar PDF
        console.log(`[OFICIO] 4/5 Salvando PDF no Drive...`);
        let targetFolderId = FOLDER_OUTPUT_ID;

        const fileName = `Oficio_${data.numero_oficio}_${data.cidade_prefeitura}.pdf`;
        const uploadResponse = await drive.files.create({
            supportsAllDrives: true,
            requestBody: {
                name: fileName,
                parents: [targetFolderId],
                mimeType: 'application/pdf',
            },
            media: {
                mimeType: 'application/pdf',
                body: pdfResponse.data,
            },
            fields: 'id, webViewLink',
        });

        // F. Limpeza
        console.log(`[OFICIO] 5/5 Excluindo doc temporário...`);
        await drive.files.delete({ fileId: newDocId, supportsAllDrives: true });

        console.log(`[OFICIO] ✅ Concluído com sucesso: ${uploadResponse.data.webViewLink}`);
        res.json({
            id: uploadResponse.data.id,
            url: uploadResponse.data.webViewLink,
            fileName: fileName,
        });

    } catch (err) {
        console.error('[OFICIO] ❌ Erro Crítico:', err.message);
        const status = err.message.includes('Token') ? 401 : 500;
        res.status(status).json({ error: err.message });
    }
});

// ─── Tratamento de erros globais ─────────────────────────────────────────────
process.on('uncaughtException', (err) => console.error('[FATAL] uncaughtException:', err));
process.on('unhandledRejection', (err) => console.error('[FATAL] unhandledRejection:', err));

// ─── Iniciar servidor ─────────────────────────────────────────────────────────
console.log('[DEBUG] Chamando app.listen...');

const server = app.listen(PORT, () => {
    console.log(`✅ Backend rodando em http://localhost:${PORT}`);
    console.log('[DEBUG] listen callback executado');
});

server.on('error', (err) => {
    console.error('❌ Erro no servidor:', err.code, err.message);
});

server.on('close', () => {
    console.error('[DEBUG] ⚠️ Servidor foi fechado!');
});

process.on('exit', (code) => {
    console.error(`[DEBUG] ⚠️ process.exit chamado com código: ${code}`);
    console.trace(); // mostra a stack de onde veio
});

process.on('beforeExit', (code) => {
    console.error(`[DEBUG] ⚠️ beforeExit disparado com código: ${code}`);
});

console.log('[DEBUG] Após app.listen — processo deveria ficar vivo');