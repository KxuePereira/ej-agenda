# Guia de publicação (gratuito)

Arquitetura: **Neon** (banco PostgreSQL) → **Render** (API Node.js) → **Vercel** (site React). As três plataformas têm plano gratuito, então o sistema não gera custo para o MEI.

> No plano gratuito do Render, a API "dorme" depois de 15 minutos sem uso. O primeiro acesso depois disso demora cerca de 30 a 50 segundos, e os seguintes são rápidos.

## 1. Banco de dados – Neon
1. Crie uma conta em neon.tech e um projeto chamado `ej-agenda` (região: São Paulo, se houver).
2. No **SQL Editor**, execute nesta ordem o conteúdo de:
   `database/migrations/001_schema.sql` → `database/migrations/002_regras_agenda.sql` → `database/seeds/001_dados_iniciais.sql`
3. Copie a **connection string** (começa com `postgres://...`).

## 2. API – Render
1. Suba o projeto no GitHub.
2. No Render: **New → Blueprint** e selecione o repositório (ele lê o `render.yaml`).
3. Preencha as variáveis:
   - `DATABASE_URL`: a connection string do Neon
   - `CORS_ORIGIN`: o endereço do site na Vercel (preencha depois do passo 3, ex.: `https://ej-agenda.vercel.app`)
4. Depois do deploy, abra `https://SEU-SERVICO.onrender.com/api/saude`. Deve aparecer `{"status":"ok"}`.
5. Crie o login do empreendedor. No **Shell** do Render:
   `npm run criar-admin -- "Nome" email@exemplo.com "senha-forte"`

## 3. Site – Vercel
1. Na Vercel: **Add New → Project**, selecione o repositório e defina **Root Directory = `frontend`**.
2. Em **Environment Variables**: `VITE_API_URL = https://SEU-SERVICO.onrender.com/api`
3. Faça o deploy e copie o endereço gerado. Volte ao Render e coloque esse endereço em `CORS_ORIGIN`.

## 4. Primeiros passos com o empreendedor
1. Entrar em `/painel` com o login criado.
2. Em **Ajustes**: preencher o WhatsApp, revisar os serviços (ocultar os que ele não faz e adicionar os que faltam) e conferir os horários.
3. Fazer um agendamento de teste pelo site e confirmar pelo painel.
4. Divulgar o link do site no WhatsApp Business e nas redes sociais dele.
