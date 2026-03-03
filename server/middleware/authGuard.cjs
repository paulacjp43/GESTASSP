// ─────────────────────────────────────────────────────────────
// Auth Guard — middleware reutilizável de autenticação Drive
// Carrega token antes da rota; retorna 401 se não existir.
// ─────────────────────────────────────────────────────────────

const { loadToken } = require('../services/tokenService.cjs');

async function requireDriveAuth(req, res, next) {
    try {
        const hasToken = await loadToken();
        if (!hasToken) {
            return res.status(401).json({ error: 'NEEDS_AUTH', code: 'NEEDS_AUTH' });
        }
        next();
    } catch (err) {
        next(err);
    }
}

module.exports = { requireDriveAuth };
