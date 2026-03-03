// ─────────────────────────────────────────────────────────────
// Token Service — CRUD de tokens Google no Supabase
// ─────────────────────────────────────────────────────────────

const { createClient } = require('@supabase/supabase-js');
const { google } = require('googleapis');
const { config } = require('../config.cjs');

const TOKEN_ID = 'system_drive_token';

// ── Clientes singleton ──────────────────────────────────────
const supabase = createClient(config.SUPABASE_URL, config.SUPABASE_ANON_KEY);

const oauth2Client = new google.auth.OAuth2(
    config.GOOGLE_CLIENT_ID,
    config.GOOGLE_CLIENT_SECRET,
    config.OAUTH_CALLBACK
);

// ── Auto-refresh: salva token renovado automaticamente ──────
oauth2Client.on('tokens', async (tokens) => {
    console.log('[OAuth] Token renovado — salvando no DB...');
    await saveToken(tokens);
});

// ── Funções de token ────────────────────────────────────────

/**
 * Carrega o token do Supabase e configura o oauth2Client.
 * @returns {boolean} true se token encontrado e configurado.
 */
async function loadToken() {
    const { data, error } = await supabase
        .from('google_tokens')
        .select('*')
        .eq('id', TOKEN_ID)
        .single();

    if (error || !data) return false;

    oauth2Client.setCredentials({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
        expiry_date: data.expiry_date,
    });

    return true;
}

/**
 * Salva/atualiza token no Supabase.
 */
async function saveToken(tokens) {
    const { error } = await supabase.from('google_tokens').upsert({
        id: TOKEN_ID,
        access_token: tokens.access_token,
        refresh_token: tokens.refresh_token || undefined,
        expiry_date: tokens.expiry_date,
        updated_at: new Date().toISOString(),
    });

    if (error) {
        console.error('[TokenService] Erro ao salvar token:', error.message);
    }
}

/**
 * Remove token do banco (logout).
 */
async function clearToken() {
    await supabase
        .from('google_tokens')
        .delete()
        .eq('id', TOKEN_ID);

    try {
        oauth2Client.revokeCredentials();
    } catch (_) { /* ignora falha na revogação */ }
}

/**
 * Retorna uma instância do Google Drive API autenticada.
 * Lança erro se não houver token.
 */
async function getAuthenticatedDrive() {
    const hasToken = await loadToken();
    if (!hasToken) {
        const err = new Error('Token não encontrado. Conecte o Google Drive primeiro.');
        err.statusCode = 401;
        err.code = 'NEEDS_AUTH';
        throw err;
    }
    return google.drive({ version: 'v3', auth: oauth2Client });
}

/**
 * Retorna instância do Google Docs API.
 */
function getDocsClient() {
    return google.docs({ version: 'v1', auth: oauth2Client });
}

module.exports = {
    supabase,
    oauth2Client,
    loadToken,
    saveToken,
    clearToken,
    getAuthenticatedDrive,
    getDocsClient,
};
