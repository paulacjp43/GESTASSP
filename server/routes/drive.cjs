// ─────────────────────────────────────────────────────────────
// Rotas Google Drive — listar e baixar arquivos
// ─────────────────────────────────────────────────────────────

const { Router } = require('express');
const { getAuthenticatedDrive } = require('../services/tokenService.cjs');
const { requireDriveAuth } = require('../middleware/authGuard.cjs');

const router = Router();

// Todas as rotas de Drive exigem autenticação
router.use(requireDriveAuth);

// 1. Listar arquivos
router.get('/list', async (req, res, next) => {
    try {
        const drive = await getAuthenticatedDrive();
        const { folderId, q } = req.query;

        let query;
        if (q) {
            query = String(q);
        } else {
            // Sanitiza folderId para evitar injeção
            const safeFolderId = folderId ? String(folderId).replace(/[^a-zA-Z0-9_-]/g, '') : null;
            const folderClause = safeFolderId ? `'${safeFolderId}' in parents and ` : '';
            query =
                `${folderClause}trashed = false and (` +
                `mimeType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' or ` +
                `mimeType = 'application/vnd.google-apps.spreadsheet' or ` +
                `mimeType = 'application/vnd.google-apps.folder')`;
        }

        console.log('[Drive] Query:', query);

        const result = await drive.files.list({
            pageSize: 100,
            fields: 'files(id, name, mimeType, modifiedTime)',
            q: query,
            supportsAllDrives: true,
            includeItemsFromAllDrives: true,
        });

        res.json(result.data.files || []);
    } catch (err) {
        next(err);
    }
});

// 2. Download de arquivo
router.get('/download/:fileId', async (req, res, next) => {
    try {
        const drive = await getAuthenticatedDrive();
        const { fileId } = req.params;
        const { mimeType } = req.query;

        const isGoogleSheet = String(mimeType).includes('google-apps.spreadsheet');

        if (isGoogleSheet) {
            console.log(`[Drive] Exportando Google Sheet ${fileId} como XLSX`);
            const response = await drive.files.export(
                { fileId, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
                { responseType: 'stream' }
            );
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            response.data.pipe(res);
        } else {
            console.log(`[Drive] Baixando arquivo ${fileId}`);
            const response = await drive.files.get(
                { fileId, alt: 'media', supportsAllDrives: true },
                { responseType: 'stream' }
            );
            res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            response.data.pipe(res);
        }
    } catch (err) {
        next(err);
    }
});

// 3. Extração de texto de PDF
router.get('/pdf/extract-text/:fileId', async (req, res, next) => {
    try {
        const { fileId } = req.params;
        const drive = await getAuthenticatedDrive();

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
        next(err);
    }
});

// 4. Buscar timbre do município na pasta do Drive
// ── 4. Buscar timbre do município na pasta do Drive
const timbreCache = new Map(); // cache em memória

router.get('/timbres/:municipio', async (req, res, next) => {
    try {
        const { municipio } = req.params;

        // Normaliza para busca (remove acentos para tentar padrão sem acento se falhar)
        const normalize = (str) => str.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
        const safeName = municipio.replace(/[^a-zA-ZÀ-ÿ0-9_ -]/g, '');
        const normalizedName = normalize(safeName);

        // Verifica cache (usa nome original)
        if (timbreCache.has(safeName)) {
            return res.json(timbreCache.get(safeName));
        }

        const drive = await getAuthenticatedDrive();
        // ID da subpasta "Timbres" encontrada dentro da pasta principal
        const TIMBRES_FOLDER = '1utit-7RJw4TQPOek_UOvfn32TNKkpRwp';

        console.log(`[Timbre] Buscando para: "${safeName}" (Normalizado: "${normalizedName}")`);

        // Busca tenta: "Timbre_Sossêgo" ou "Timbre_Sossego" ou "Timbre Sossêgo" etc.
        // Google Drive search is case-insensitive by default for 'name contains'
        const queries = [
            `'${TIMBRES_FOLDER}' in parents and name contains 'Timbre_${safeName}' and trashed = false`,
            `'${TIMBRES_FOLDER}' in parents and name contains '${safeName}' and trashed = false`,
            `'${TIMBRES_FOLDER}' in parents and name contains 'Timbre_${normalizedName}' and trashed = false`,
            `'${TIMBRES_FOLDER}' in parents and name contains '${normalizedName}' and trashed = false`
        ];

        let files = [];
        for (const q of queries) {
            const result = await drive.files.list({
                q,
                fields: 'files(id, name, mimeType)',
                supportsAllDrives: true,
                includeItemsFromAllDrives: true,
            });
            if (result.data.files?.length > 0) {
                files = result.data.files;
                break;
            }
        }

        if (files.length === 0) {
            console.warn(`[Timbre] ❌ Não encontrado para "${safeName}"`);
            return res.status(404).json({ error: `Timbre não encontrado para '${safeName}'` });
        }

        const file = files[0];
        console.log(`[Timbre] Encontrado: ${file.name} (${file.id})`);

        // Baixa o conteúdo como arraybuffer
        const response = await drive.files.get(
            { fileId: file.id, alt: 'media', supportsAllDrives: true },
            { responseType: 'arraybuffer' }
        );

        const base64 = Buffer.from(response.data).toString('base64');
        const mimeType = file.mimeType || 'image/png';
        const dataUri = `data:${mimeType};base64,${base64}`;

        // Cache por 30 min
        const result = { dataUri, fileName: file.name };
        timbreCache.set(safeName, result);
        setTimeout(() => timbreCache.delete(safeName), 30 * 60 * 1000);

        console.log(`[Timbre] ✅ ${file.name} (${Math.round(base64.length / 1024)}KB)`);
        res.json(result);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
