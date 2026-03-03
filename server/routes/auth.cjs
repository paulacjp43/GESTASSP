// ─────────────────────────────────────────────────────────────
// Rotas de Autenticação Google OAuth
// ─────────────────────────────────────────────────────────────

const { Router } = require('express');
const { oauth2Client, saveToken, clearToken } = require('../services/tokenService.cjs');
const { config } = require('../config.cjs');

const router = Router();

// 1. Gerar URL de autenticação
router.get('/google', (_req, res) => {
    const url = oauth2Client.generateAuthUrl({
        access_type: 'offline',
        prompt: 'consent',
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
router.get('/google/callback', async (req, res, next) => {
    const { code } = req.query;
    if (!code) return res.status(400).send('Código não encontrado');

    try {
        const { tokens } = await oauth2Client.getToken(code);
        oauth2Client.setCredentials(tokens);
        await saveToken(tokens);
        console.log('[Auth] ✅ Token salvo com sucesso');
        res.redirect(`${config.FRONTEND_URL}/#/agreements?status=success`);
    } catch (err) {
        console.error('[Auth] Erro no callback:', err.message);
        next(err);
    }
});

// 3. Logout — limpa tokens
router.post('/clear', async (_req, res, next) => {
    try {
        await clearToken();
        console.log('[Auth] Tokens removidos.');
        res.json({ ok: true, message: 'Conexão removida. Por favor, re-autentique.' });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
