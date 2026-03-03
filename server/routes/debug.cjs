// ─────────────────────────────────────────────────────────────
// Rotas de Debug/Diagnóstico
// ⚠️ Desabilitadas automaticamente em produção
// ─────────────────────────────────────────────────────────────

const { Router } = require('express');
const { getAuthenticatedDrive } = require('../services/tokenService.cjs');
const { requireDriveAuth } = require('../middleware/authGuard.cjs');
const { config } = require('../config.cjs');

const router = Router();

// Guard: desabilita todas as rotas debug em produção
router.use((req, res, next) => {
    if (config.IS_PRODUCTION) {
        return res.status(404).json({ error: 'Not found' });
    }
    next();
});

router.use(requireDriveAuth);

// Inspecionar template e pastas do Drive
router.get('/template', async (_req, res, next) => {
    try {
        const drive = await getAuthenticatedDrive();

        const [template, pastaDestino, pastaTimbres] = await Promise.all([
            drive.files.get({
                fileId: config.DRIVE.TEMPLATE_OFICIO,
                fields: 'id, name, mimeType, capabilities, shared, owners',
                supportsAllDrives: true,
            }),
            drive.files.get({
                fileId: config.DRIVE.FOLDER_OUTPUT,
                fields: 'id, name, capabilities',
                supportsAllDrives: true,
            }),
            drive.files.get({
                fileId: config.DRIVE.FOLDER_TIMBRES,
                fields: 'id, name, capabilities',
                supportsAllDrives: true,
            }),
        ]);

        res.json({
            template: {
                id: template.data.id,
                name: template.data.name,
                mimeType: template.data.mimeType,
                canCopy: template.data.capabilities?.canCopy,
                canEdit: template.data.capabilities?.canEdit,
                shared: template.data.shared,
            },
            pasta_oficios_gerados: {
                id: pastaDestino.data.id,
                name: pastaDestino.data.name,
                canAddChildren: pastaDestino.data.capabilities?.canAddChildren,
            },
            pasta_timbres: {
                id: pastaTimbres.data.id,
                name: pastaTimbres.data.name,
                canAddChildren: pastaTimbres.data.capabilities?.canAddChildren,
            },
        });
    } catch (err) {
        next(err);
    }
});

// Inspecionar conteúdo de planilhas na pasta root
router.get('/file-content', async (_req, res, next) => {
    try {
        const drive = await getAuthenticatedDrive();
        const folderId = config.DRIVE.ROOT_FOLDER;

        const listResult = await drive.files.list({
            pageSize: 10,
            fields: 'files(id, name, mimeType, size)',
            q: `trashed = false and '${folderId}' in parents`,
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
                        secondRow: jsonRows[1] || null,
                    };
                }

                results.push({ name: file.name, mimeType: file.mimeType, sheetNames: workbook.SheetNames, sheets: sheetsData });
            } catch (fileErr) {
                results.push({ name: file.name, error: fileErr.message });
            }
        }

        res.json({ files: results });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
