# GESTASSP
Aplicativo em desenvolvimento para gerenciamento de propostas e convênios (ASSP – Assessoria e Planejamento).

## ✨ Principais funcionalidades
- Cadastro e acompanhamento de propostas/convênios
- Alertas e organização de informações
- Integrações e utilitários para rotina administrativa (em evolução)

## 🧰 Tecnologias
- React + TypeScript
- Vite
- Node/Express (backend)
- Supabase
- Outras libs: xlsx, pdf-parse, etc.

## ▶️ Como rodar localmente
Pré-requisitos: Node.js (LTS)

1) Instale as dependências
npm install

2) Crie um arquivo .env.local (não sobe pro GitHub)
Exemplo:
GEMINI_API_KEY=...
SUPABASE_URL=...
SUPABASE_ANON_KEY=...

3) Rode o projeto (frontend + backend)
npm run start

## 📌 Scripts úteis
- npm run dev (somente frontend)
- npm run backend (somente backend)
- npm run build (build)
