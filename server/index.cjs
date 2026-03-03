// ─────────────────────────────────────────────────────────────
// GESTASSP CRM — Backend Server (Entry Point)
//
// Arquitetura em camadas:
//   server/config.cjs              → configuração centralizada
//   server/middleware/*.cjs         → error handler, auth guard
//   server/routes/*.cjs             → rotas HTTP
//   server/services/tokenService.cjs → gestão de tokens OAuth
// ─────────────────────────────────────────────────────────────

const express = require('express');
const cors = require('cors');
const { config, validateEnv } = require('./config.cjs');
const { errorHandler } = require('./middleware/errorHandler.cjs');

// ── Validação obrigatória de env vars ────────────────────────
validateEnv();

// ── Log de diagnóstico ───────────────────────────────────────
console.log('=== DIAGNÓSTICO DE VARIÁVEIS ===');
console.log('SUPABASE_URL    :', config.SUPABASE_URL ? '✅' : '❌ FALTANDO');
console.log('SUPABASE_KEY    :', config.SUPABASE_ANON_KEY ? '✅' : '❌ FALTANDO');
console.log('GOOGLE_CLIENT_ID:', config.GOOGLE_CLIENT_ID ? '✅' : '❌ FALTANDO');
console.log('GOOGLE_SECRET   :', config.GOOGLE_CLIENT_SECRET ? '✅' : '❌ FALTANDO');
console.log('TEMPLATE_DOC_ID :', config.DRIVE.TEMPLATE_OFICIO ? '✅' : '⚠️ não definido');
console.log('FOLDER_OUTPUT_ID:', config.DRIVE.FOLDER_OUTPUT ? '✅' : '⚠️ não definido');
console.log('================================');

// ── Express App ──────────────────────────────────────────────
const app = express();

// Middleware global
app.use(cors({ origin: config.CORS_ORIGIN }));
app.use(express.json());

// ── Rotas ────────────────────────────────────────────────────
const authRoutes = require('./routes/auth.cjs');
const driveRoutes = require('./routes/drive.cjs');
const debugRoutes = require('./routes/debug.cjs');
const aiRoutes = require('./routes/ai.cjs');

app.use('/api/auth', authRoutes);
app.use('/api/drive', driveRoutes);
app.use('/api/debug', debugRoutes);
app.use('/api/ai', aiRoutes);

// Health check (DEVE vir ANTES do catch-all /api/pdf)
app.get('/health', (_req, res) => {
    res.json({
        ok: true,
        timestamp: new Date().toISOString(),
        version: '2.0.0',
    });
});
app.get('/api/pdf/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
});

// Compat: frontend chama /api/pdf/extract-text/:fileId (rota antiga)
// O drive router espera /pdf/extract-text/:fileId internamente,
// então reescrevemos a URL antes de delegar.
app.use('/api/pdf', (req, res, next) => {
    req.url = '/pdf' + req.url; // /extract-text/X → /pdf/extract-text/X
    driveRoutes(req, res, next);
});

// ── Tratamento de erros centralizado (DEVE ser o último) ────
app.use(errorHandler);

// ── Iniciar servidor ─────────────────────────────────────────
const server = app.listen(config.PORT, () => {
    console.log(`\n🚀 Backend GESTASSP v2.0: http://localhost:${config.PORT}`);
    console.log(`   CORS permitido: ${config.CORS_ORIGIN}`);
    if (config.DRIVE.TEMPLATE_OFICIO) {
        console.log(`   📄 Template:        ${config.DRIVE.TEMPLATE_OFICIO}`);
        console.log(`   🖼️  Timbres:         ${config.DRIVE.FOLDER_TIMBRES}`);
        console.log(`   📁 Output:          ${config.DRIVE.FOLDER_OUTPUT}`);
    }
    console.log('');
});

server.on('error', (err) => {
    console.error('❌ Erro no servidor:', err.code, err.message);
});

// ── Tratamento de erros globais do processo ──────────────────
process.on('uncaughtException', (err) => console.error('[FATAL] uncaughtException:', err));
process.on('unhandledRejection', (err) => console.error('[FATAL] unhandledRejection:', err));
