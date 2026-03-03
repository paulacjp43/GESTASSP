// ─────────────────────────────────────────────────────────────
// Middleware de tratamento de erros centralizado
// Formato de resposta consistente para toda a API
// ─────────────────────────────────────────────────────────────

const { config } = require('../config.cjs');

class AppError extends Error {
    constructor(message, statusCode = 500, code = 'INTERNAL_ERROR') {
        super(message);
        this.statusCode = statusCode;
        this.code = code;
        this.name = 'AppError';
    }
}

class AuthError extends AppError {
    constructor(message = 'Autenticação necessária') {
        super(message, 401, 'NEEDS_AUTH');
    }
}

/**
 * Middleware global de erros — deve ser registrado ÚLTIMO no Express.
 */
function errorHandler(err, req, res, _next) {
    // Detecta erros Google OAuth automaticamente
    const isAuthError =
        err.code === 'NEEDS_AUTH' ||
        err.statusCode === 401 ||
        err.code === 401 ||
        String(err.message).includes('invalid_grant') ||
        String(err.message).includes('Token não encontrado');

    const statusCode = isAuthError ? 401 : (err.statusCode || 500);
    const errorCode = isAuthError ? 'NEEDS_AUTH' : (err.code || 'INTERNAL_ERROR');

    console.error(`[ERROR] ${statusCode} ${errorCode}: ${err.message}`);

    const response = {
        error: err.message,
        code: errorCode,
    };

    // Em dev, incluir stack trace para diagnóstico
    if (!config.IS_PRODUCTION) {
        response.stack = err.stack;
        if (err.details) response.details = err.details;
    }

    res.status(statusCode).json(response);
}

module.exports = { errorHandler, AppError, AuthError };
