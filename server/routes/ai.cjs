// ─────────────────────────────────────────────────────────────
// Rotas AI — Proxy seguro para Gemini API
// A API key NUNCA sai do servidor
// ─────────────────────────────────────────────────────────────

const { Router } = require('express');
const { config } = require('../config.cjs');

const router = Router();

// Lista de modelos com fallback automático
const MODEL_LIST = [
    'gemini-2.0-flash',
    'gemini-flash-latest',
    'gemini-pro-latest',
    'gemini-2.5-flash',
    'gemini-1.5-flash',
];

/**
 * POST /api/ai/generate
 * Proxy genérico para Gemini generateContent.
 *
 * Body:
 *   { contents, generationConfig, responseSchema? }
 *
 * O backend injeta a API key e tenta múltiplos modelos.
 */
router.post('/generate', async (req, res, next) => {
    try {
        const apiKey = process.env.GEMINI_API_KEY || process.env.VITE_GEMINI_API_KEY;

        if (!apiKey) {
            const err = new Error('GEMINI_API_KEY não configurada no servidor');
            err.statusCode = 500;
            throw err;
        }

        const { contents, generationConfig, responseSchema, model: preferredModel } = req.body;

        if (!contents || !Array.isArray(contents)) {
            return res.status(400).json({ error: 'Campo "contents" é obrigatório e deve ser um array.' });
        }

        // Monta lista de modelos: preferido primeiro (se especificado), depois fallbacks
        const modelsToTry = preferredModel
            ? [preferredModel, ...MODEL_LIST.filter(m => m !== preferredModel)]
            : MODEL_LIST;

        let lastError = null;

        for (const modelId of modelsToTry) {
            try {
                console.log(`[AI] Tentando modelo: ${modelId}`);

                const url = `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent?key=${apiKey}`;

                const body = { contents };

                // GenerationConfig
                if (generationConfig) {
                    body.generationConfig = { ...generationConfig };

                    // Se tem responseSchema, injeta no generationConfig
                    if (responseSchema) {
                        body.generationConfig.responseMimeType = 'application/json';
                        body.generationConfig.responseSchema = responseSchema;
                    }
                } else if (responseSchema) {
                    body.generationConfig = {
                        responseMimeType: 'application/json',
                        responseSchema,
                    };
                }

                const response = await fetch(url, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body),
                });

                const result = await response.json();

                if (!response.ok) {
                    const status = response.status;
                    const msg = result?.error?.message || 'Erro desconhecido';

                    console.warn(`[AI] Falha em ${modelId} (${status}): ${msg}`);

                    // 429 Rate Limit — repassa ao frontend para retry
                    if (status === 429) {
                        return res.status(429).json({
                            error: 'RATE_LIMIT_EXCEEDED',
                            message: msg,
                        });
                    }

                    // 404/400/500 no modelo — tenta próximo
                    if (status === 404 || status === 400 || status === 500) {
                        lastError = new Error(msg);
                        continue;
                    }

                    return res.status(status).json({ error: msg });
                }

                // Extração do texto
                const text = result?.candidates?.[0]?.content?.parts?.[0]?.text;

                if (!text || !text.trim()) {
                    console.warn(`[AI] Modelo ${modelId} retornou resposta vazia.`);
                    lastError = new Error(`Modelo ${modelId} retornou vazia`);
                    continue;
                }

                console.log(`[AI] ✅ Sucesso com: ${modelId} (${text.length} chars)`);

                return res.json({
                    text: text.trim(),
                    model: modelId,
                    candidates: result.candidates,
                });

            } catch (err) {
                console.error(`[AI] Erro em ${modelId}:`, err.message);
                lastError = err;
            }
        }

        // Todos os modelos falharam
        const err = lastError || new Error('Nenhum modelo disponível no momento.');
        err.statusCode = 503;
        throw err;

    } catch (err) {
        next(err);
    }
});

module.exports = router;
