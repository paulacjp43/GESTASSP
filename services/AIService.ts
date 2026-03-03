// ─────────────────────────────────────────────────────────────
// AIService — Geração de corpo de ofício via backend proxy
// A API key NUNCA sai do servidor
// ─────────────────────────────────────────────────────────────

const BACKEND_URL = 'http://localhost:3001';

const systemPrompt =
    `És um consultor sénior da ASSP – Assessoria e Planejamento, perito em ` +
    `captação de recursos governamentais. Redige o corpo de um ofício formal ` +
    `para municípios da Paraíba. Usa tom institucional, cita termos técnicos ` +
    `como Plataforma Transferegov e foca no impacto social. ` +
    `Retorna APENAS o texto do corpo.`;

export const AIService = {
    generateOficioBody: async (contexto: string): Promise<string> => {
        const response = await fetch(`${BACKEND_URL}/api/ai/generate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                contents: [
                    {
                        role: 'user',
                        parts: [
                            { text: systemPrompt },
                            { text: `Contexto para o ofício:\n${contexto}` },
                        ],
                    },
                ],
                generationConfig: {
                    temperature: 0.7,
                    maxOutputTokens: 2048,
                    topP: 0.95,
                    topK: 40,
                },
            }),
        });

        if (response.status === 429) {
            const error = new Error('RATE_LIMIT_EXCEEDED');
            (error as any).status = 429;
            throw error;
        }

        if (!response.ok) {
            const data = await response.json().catch(() => ({ error: 'Erro desconhecido' }));
            throw new Error(data.error || `Erro ${response.status}`);
        }

        const data = await response.json();

        if (!data.text) {
            throw new Error('Resposta da IA veio vazia.');
        }

        console.log(`[AIService] ✅ Sucesso com modelo: ${data.model}`);
        return data.text;
    },
};
