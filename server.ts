import express from 'express';
import cors from 'cors';
import { google } from 'googleapis';
import dotenv from 'dotenv';
import { Readable } from 'stream';
import { createClient } from '@supabase/supabase-js';

dotenv.config({ path: '.env.local' });

const app = express();
const PORT = 3001;

app.use(cors({ origin: 'http://localhost:3000' }));
app.use(express.json());

// ─────────────────────────────────────────────────────────────
// IDs FIXOS DO GOOGLE DRIVE — ASSP
// ─────────────────────────────────────────────────────────────
const DRIVE_IDS = {
    ROOT:            '1IHEpZ963RWIJl6dE0Sy1wg7oeIeyyabC', // Pasta raiz GESTASSP
    TEMPLATE_OFICIO: '1grdW2FZR56Kz_cvFHXBwK3l66P52ovqp', // Google Docs template
    TIMBRES:         '1utit-7RJw4TQPOek_UOvfn32TNKkpRwp', // Pasta timbres PNG
    OFICIOS_GERADOS: '1QaqdKruTwP93BcNmku3paiShYQoNmYdH', // Pasta PDFs gerados
} as const;

// ── Supabase ──────────────────────────────────────────────────
const supabase = createClient(
    process.env.VITE_SUPABASE_URL!,
    process.env.VITE_SUPABASE_ANON_KEY!
);

// ── OAuth2 Client ─────────────────────────────────────────────
const oauth2Client = new google.auth.OAuth2(
    process.env.GOOGLE_CLIENT_ID,
    process.env.GOOGLE_CLIENT_SECRET,
    'http://localhost:3001/api/auth/google/callback'
);

// ── Helper: carrega token do Supabase ────────────────────────
const loadToken = async (): Promise<boolean> => {
    const { data, error } = await supabase
        .from('google_tokens')
        .select('*')
        .eq('id', 'system_drive_token')
        .single();

    if (error || !data) return false;

    oauth2Client.setCredentials({
        access_token:  data.access_token,
        refresh_token: data.refresh_token,
        expiry_date:   data.expiry_date,
    });

    return true;
};

// ── Helper: salva token atualizado ───────────────────────────
const saveToken = async (tokens: any) => {
    await supabase.from('google_tokens').upsert({
        id:            'system_drive_token',
        access_token:  tokens.access_token,
        refresh_token: tokens.refresh_token ?? undefined,
        expiry_date:   tokens.expiry_date,
        updated_at:    new Date().toISOString(),
    });
};

// Auto-renova token
oauth2Client.on('tokens', async (tokens) => {
    console.log('[OAuth] Token renovado — salvando no DB...');
    await saveToken(tokens);
});

// ─────────────────────────────────────────────────────────────
// ROTAS AUTH
// ─────────────────────────────────────────────────────────────

// 1. Gera URL de autenticação
app.get('/api/auth/google', (_req, res) => {
    const url = oauth2Client.generateAuthUrl({
        access_type: 'offline',
        prompt:      'consent',
        scope: [
            'https://www.googleapis.com/auth/drive',
            'https://www.googleapis.com/auth/documents',
            'https://www.googleapis.com/auth/userinfo.profile',
            'https://www.googleapis.com/auth/userinfo.email',
        ],
    });
    res.json({ url });
});

// 2. Callback OAuth
app.get('/api/auth/google/callback', async (req, res) => {
    const { code } = req.query;
    if (!code) return res.status(400).send('Code não encontrado');

    try {
        const { tokens } = await oauth2Client.getToken(code as string);
        oauth2Client.setCredentials(tokens);
        await saveToken(tokens);
        console.log('[OAuth] ✅ Token salvo com sucesso');
        res.redirect('http://localhost:3000/#/agreements?status=success');
    } catch (err) {
        console.error('[OAuth] Erro no callback:', err);
        res.status(500).send('Falha na autenticação');
    }
});

// 3. Logout — limpa tokens
app.post('/api/auth/clear', async (_req, res) => {
    try {
        await supabase
            .from('google_tokens')
            .delete()
            .eq('id', 'system_drive_token');

        oauth2Client.revokeCredentials().catch(() => {});
        res.json({ ok: true });
    } catch (err: any) {
        res.status(500).json({ error: err.message });
    }
});

// ─────────────────────────────────────────────────────────────
// ROTAS DRIVE
// ─────────────────────────────────────────────────────────────

// 4. Lista arquivos
app.get('/api/drive/list', async (req, res) => {
    const hasToken = await loadToken();
    if (!hasToken) return res.status(401).json({ error: 'NEEDS_AUTH' });

    try {
        const drive = google.drive({ version: 'v3', auth: oauth2Client });
        const { folderId, q } = req.query;

        let query: string;
        if (q) {
            query = q as string;
        } else {
            const folderClause = folderId ? `'${folderId}' in parents and ` : '';
            query =
                `${folderClause}trashed = false and (` +
                `mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' or ` +
                `mimeType = 'application/vnd.google-apps.spreadsheet')`;
        }

        console.log('[Drive] Query:', query);

        const result = await drive.files.list({
            pageSize:                  100,
            fields:                    'files(id, name, mimeType, modifiedTime)',
            q:                         query,
            supportsAllDrives:         true,
            includeItemsFromAllDrives: true,
        });

        res.json(result.data.files || []);

    } catch (err: any) {
        console.error('[Drive] Erro ao listar:', err.message);
        if (err.code === 401 || String(err.message).includes('invalid_grant')) {
            return res.status(401).json({ error: 'NEEDS_AUTH' });
        }
        res.status(500).json({ error: err.message });
    }
});

// 5. Download de arquivo
app.get('/api/drive/download/:fileId', async (req, res) => {
    const hasToken = await loadToken();
    if (!hasToken) return res.status(401).json({ error: 'NEEDS_AUTH' });

    const { fileId }   = req.params;
    const { mimeType } = req.query;

    try {
        const drive = google.drive({ version: 'v3', auth: oauth2Client });
        const isGoogleSheet = String(mimeType).includes('google-apps.spreadsheet');

        if (isGoogleSheet) {
            console.log(`[Drive] Exportando Google Sheet ${fileId} como XLSX`);
            const response = await drive.files.export(
                { fileId, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
                { responseType: 'stream' }
            );
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            (response.data as any).pipe(res);
        } else {
            console.log(`[Drive] Baixando arquivo ${fileId}`);
            const response = await drive.files.get(
                { fileId, alt: 'media', supportsAllDrives: true },
                { responseType: 'stream' }
            );
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            (response.data as any).pipe(res);
        }

    } catch (err: any) {
        console.error('[Drive] Erro no download:', err.message);
        if (err.code === 401) return res.status(401).json({ error: 'NEEDS_AUTH' });
        res.status(500).json({ error: err.message });
    }
});

// ─────────────────────────────────────────────────────────────
// ROTA DIAGNÓSTICO — remover após validar em produção
// ─────────────────────────────────────────────────────────────
app.get('/api/debug/template', async (_req, res) => {
    const hasToken = await loadToken();
    if (!hasToken) return res.status(401).json({ error: 'NEEDS_AUTH' });

    const drive = google.drive({ version: 'v3', auth: oauth2Client });

    try {
        const [template, pastaDestino, pastaTimbres] = await Promise.all([
            drive.files.get({
                fileId:            DRIVE_IDS.TEMPLATE_OFICIO,
                fields:            'id, name, mimeType, capabilities, shared, owners',
                supportsAllDrives: true,
            }),
            drive.files.get({
                fileId:            DRIVE_IDS.OFICIOS_GERADOS,
                fields:            'id, name, capabilities',
                supportsAllDrives: true,
            }),
            drive.files.get({
                fileId:            DRIVE_IDS.TIMBRES,
                fields:            'id, name, capabilities',
                supportsAllDrives: true,
            }),
        ]);

        res.json({
            template: {
                id:       template.data.id,
                name:     template.data.name,
                mimeType: template.data.mimeType,
                canCopy:  (template.data.capabilities as any)?.canCopy,
                canEdit:  (template.data.capabilities as any)?.canEdit,
                shared:   template.data.shared,
            },
            pasta_oficios_gerados: {
                id:             pastaDestino.data.id,
                name:           pastaDestino.data.name,
                canAddChildren: (pastaDestino.data.capabilities as any)?.canAddChildren,
            },
            pasta_timbres: {
                id:             pastaTimbres.data.id,
                name:           pastaTimbres.data.name,
                canAddChildren: (pastaTimbres.data.capabilities as any)?.canAddChildren,
            },
        });

    } catch (err: any) {
        res.status(500).json({
            erro:    err.message,
            detalhe: err?.response?.data,
        });
    }
});

// ─────────────────────────────────────────────────────────────
// ROTA GERAÇÃO DE OFÍCIO
// ─────────────────────────────────────────────────────────────

// 6. Gerar Ofício PDF
app.post('/api/oficios/generate', async (req, res) => {
    const hasToken = await loadToken();
    if (!hasToken) return res.status(401).json({ error: 'NEEDS_AUTH' });

    const data = req.body;
    let newDocId: string | null = null;

    try {
        const drive = google.drive({ version: 'v3', auth: oauth2Client });
        const docs  = google.docs({ version: 'v1', auth: oauth2Client });

        // ── A: Copiar template direto para Oficios_Gerados ───
        console.log(`[Oficio] Copiando template ${DRIVE_IDS.TEMPLATE_OFICIO}...`);

        const copyResponse = await drive.files.copy({
            fileId:            DRIVE_IDS.TEMPLATE_OFICIO, // ✅ ID correto do template
            supportsAllDrives: true,
            fields:            'id, name',
            requestBody: {
                name:    `_tmp_${data.numero_oficio}_${data.cidade_prefeitura}_${data.ano}`,
                parents: [DRIVE_IDS.OFICIOS_GERADOS],     // ✅ ID correto da pasta destino
            },
        });

        newDocId = copyResponse.data.id!;
        if (!newDocId) throw new Error('ID do documento copiado veio nulo');
        console.log(`[Oficio] ✅ Cópia criada: ${newDocId}`);

        // ── B: Montar substituições das tags ─────────────────
        const tagsObrigatorias = [
            'corpo_texto_ia',
            'assunto_oficio',
            'cidade_prefeitura',
            'nome_prefeito',
            'nome_destinatario',
            'cargo_destinatario',
            'cargo_destinatario_curto',
            'orgao_destino',
            'endereco_destino',
            'numero_oficio',
            'ano',
            'data_extenso',
        ];

        const requests: any[] = tagsObrigatorias.map(tag => ({
            replaceAllText: {
                containsText: { text: `{{${tag}}}`, matchCase: true },
                replaceText:  String(data[tag] ?? ''),
            },
        }));

        // Tags extras vindas no body
        Object.entries(data).forEach(([key, value]) => {
            if (!tagsObrigatorias.includes(key) && typeof value !== 'object') {
                requests.push({
                    replaceAllText: {
                        containsText: { text: `{{${key}}}`, matchCase: true },
                        replaceText:  String(value),
                    },
                });
            }
        });

        // ── C: Buscar Timbre do Município ─────────────────────
        const nomeTimbre = `Timbre_${data.cidade_prefeitura}.png`;
        console.log(`[Oficio] Buscando timbre: '${nomeTimbre}'...`);

        const timbreSearch = await drive.files.list({
            q:                         `'${DRIVE_IDS.TIMBRES}' in parents and name = '${nomeTimbre}' and trashed = false`,
            fields:                    'files(id, name)',
            supportsAllDrives:         true,
            includeItemsFromAllDrives: true,
        });

        if (timbreSearch.data.files && timbreSearch.data.files.length > 0) {
            console.log(`[Oficio] ✅ Timbre encontrado: ${timbreSearch.data.files[0].name}`);
        } else {
            console.warn(`[Oficio] ⚠️ Timbre não encontrado para '${data.cidade_prefeitura}'`);
        }

        // Sempre limpa a tag do timbre (inserção real de imagem é fase futura)
        requests.push({
            replaceAllText: {
                containsText: { text: '{{imagem_timbre}}', matchCase: true },
                replaceText:  '',
            },
        });

        // ── D: Aplicar substituições no Google Doc ────────────
        await docs.documents.batchUpdate({
            documentId:  newDocId,
            requestBody: { requests },
        });
        console.log('[Oficio] ✅ Tags substituídas.');

        // ── E: Exportar Doc → PDF como ArrayBuffer ────────────
        console.log('[Oficio] Exportando para PDF...');

        const pdfResponse = await drive.files.export(
            { fileId: newDocId, mimeType: 'application/pdf' },
            { responseType: 'arraybuffer' }             // ✅ buffer completo, sem risco de stream cortado
        );

        const pdfBuffer = Buffer.from(pdfResponse.data as ArrayBuffer);
        console.log(`[Oficio] ✅ PDF: ${pdfBuffer.byteLength} bytes`);

        // ── F: Upload do PDF final em Oficios_Gerados ─────────
        const fileName = `Oficio_${data.numero_oficio}_${data.cidade_prefeitura}_${data.ano}.pdf`;
        console.log(`[Oficio] Uploading '${fileName}'...`);

        const uploadResponse = await drive.files.create({
            supportsAllDrives: true,
            fields:            'id, webViewLink',
            requestBody: {
                name:     fileName,
                parents:  [DRIVE_IDS.OFICIOS_GERADOS],  // ✅ ID fixo correto
                mimeType: 'application/pdf',
            },
            media: {
                mimeType: 'application/pdf',
                body:     Readable.from(pdfBuffer),      // ✅ stream gerado do buffer completo
            },
        });

        const pdfId  = uploadResponse.data.id!;
        const pdfUrl = uploadResponse.data.webViewLink!;

        // ── G: Tornar PDF acessível via link público ──────────
        await drive.permissions.create({
            fileId:            pdfId,
            supportsAllDrives: true,
            requestBody:       { role: 'reader', type: 'anyone' },
        });
        console.log('[Oficio] ✅ Permissão pública aplicada.');

        // ── H: Deletar Doc temporário ─────────────────────────
        await drive.files.delete({
            fileId:            newDocId,
            supportsAllDrives: true,
        });
        console.log('[Oficio] 🗑️ Doc temporário removido.');
        newDocId = null;

        console.log(`[Oficio] 🎉 PDF disponível: ${pdfUrl}`);

        res.json({
            id:       pdfId,
            url:      pdfUrl,
            fileName: fileName,
        });

    } catch (err: any) {
        // Limpeza do doc temporário se algo falhou no meio
        if (newDocId) {
            try {
                const drive = google.drive({ version: 'v3', auth: oauth2Client });
                await drive.files.delete({ fileId: newDocId, supportsAllDrives: true });
                console.log('[Oficio] 🧹 Doc temporário removido após erro.');
            } catch (_) { /* ignora falha na limpeza */ }
        }

        const mensagem = err?.response?.data?.error?.message || err.message;
        console.error('[Oficio] ❌ Erro:', mensagem);
        res.status(500).json({ error: mensagem });
    }
});

// ─────────────────────────────────────────────────────────────
// HEALTH CHECK
// ─────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
    res.json({
        ok:        true,
        timestamp: new Date().toISOString(),
        drive_ids: DRIVE_IDS,
    });
});

// ─────────────────────────────────────────────────────────────
app.listen(PORT, () => {
    console.log(`\n🚀 Backend ASSP: http://localhost:${PORT}`);
    console.log(`   GOOGLE_CLIENT_ID:     ${process.env.GOOGLE_CLIENT_ID     ? '✅' : '❌ FALTANDO'}`);
    console.log(`   GOOGLE_CLIENT_SECRET: ${process.env.GOOGLE_CLIENT_SECRET ? '✅' : '❌ FALTANDO'}`);
    console.log(`   SUPABASE_URL:         ${process.env.VITE_SUPABASE_URL    ? '✅' : '❌ FALTANDO'}`);
    console.log(`\n   📄 TEMPLATE:         ${DRIVE_IDS.TEMPLATE_OFICIO}`);
    console.log(`   🖼️  TIMBRES:          ${DRIVE_IDS.TIMBRES}`);
    console.log(`   📁 OFICIOS_GERADOS:  ${DRIVE_IDS.OFICIOS_GERADOS}`);
    console.log(`   📁 ROOT:             ${DRIVE_IDS.ROOT}\n`);
});
