// ─────────────────────────────────────────────────────────────
// Configuração centralizada — todas as env vars e constantes
// ─────────────────────────────────────────────────────────────

const requiredVars = [
    'VITE_SUPABASE_URL',
    'VITE_SUPABASE_ANON_KEY',
    'GOOGLE_CLIENT_ID',
    'GOOGLE_CLIENT_SECRET',
];

function validateEnv() {
    const missing = requiredVars.filter(v => !process.env[v]);
    if (missing.length > 0) {
        console.error(`❌ ERRO FATAL: Variáveis de ambiente faltando: ${missing.join(', ')}`);
        console.error('   Verifique o arquivo .env.local');
        process.exit(1);
    }
}

const config = {
    PORT: parseInt(process.env.PORT || '3001', 10),
    CORS_ORIGIN: process.env.CORS_ORIGIN || 'http://localhost:3000',
    OAUTH_CALLBACK: process.env.OAUTH_CALLBACK || 'http://localhost:3001/api/auth/google/callback',
    FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:3000',

    // Supabase
    SUPABASE_URL: process.env.VITE_SUPABASE_URL,
    SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY,

    // Google OAuth
    GOOGLE_CLIENT_ID: process.env.GOOGLE_CLIENT_ID,
    GOOGLE_CLIENT_SECRET: process.env.GOOGLE_CLIENT_SECRET,

    // Google Drive IDs (da .env.local, sem hardcode)
    DRIVE: {
        ROOT_FOLDER: process.env.ROOT_FOLDER_ID,
        TEMPLATE_OFICIO: process.env.TEMPLATE_DOC_ID,
        FOLDER_TIMBRES: process.env.FOLDER_TIMBRES_ID,
        FOLDER_OUTPUT: process.env.FOLDER_OUTPUT_ID,
    },

    // Ambiente
    IS_PRODUCTION: process.env.NODE_ENV === 'production',
};

module.exports = { config, validateEnv };
