# EJ Agenda – Sistema de Agendamento para a EJ Serviços Gerais

Projeto de extensão do curso de Ciência da Computação (UNIP, Campus Marquês), desenvolvido de forma voluntária para um microempreendedor individual (MEI) da Zona Norte de São Paulo.

- **Clientes** agendam visitas para orçamento pelo site, vendo apenas horários livres.
- **O empreendedor** organiza visitas, obras e folgas em um painel.

| Entrega | Status |
|---|---|
| 1. Banco de dados (PostgreSQL) | ✅ Concluída |
| 2. Back-end (Node.js + Express) | ✅ Concluída |
| 3. Front-end (React) + publicação | ✅ Concluída |

## Estrutura

```
ej-agenda/
├── database/
│   ├── migrations/
│   │   ├── 001_schema.sql          # tabelas, tipos, índices, auditoria
│   │   └── 002_regras_agenda.sql   # regras da agenda, funções e visões
│   ├── seeds/
│   │   └── 001_dados_iniciais.sql  # empresa, horários e serviços
│   ├── tests/
│   │   └── test_regras_agenda.sql  # 11 testes automatizados
│   └── setup.sh                    # cria o banco e roda tudo
├── frontend/                       # site do cliente e painel (React + Vite)
│   └── src/pages/{public,admin}/
├── render.yaml                     # publicação da API no Render
├── backend/
│   ├── src/
│   │   ├── app.js                  # configuração do Express
│   │   ├── server.js               # inicia o servidor
│   │   ├── db.js                   # conexão com o PostgreSQL
│   │   ├── middleware/             # login (JWT) e tratamento de erros
│   │   └── routes/                 # rotas públicas, auth e painel (admin)
│   ├── scripts/criar-admin.js      # cria o usuário do empreendedor
│   ├── tests/                      # 38 testes de integração (Jest + Supertest)
│   └── .env.example
└── docs/
    ├── requisitos.md               # levantamento de requisitos
    ├── api.md                      # documentação da API
    ├── publicacao.md               # guia de publicação gratuita (Neon + Render + Vercel)
    └── manual-do-usuario.md        # como o empreendedor usa o sistema
    ├── diagrama_er.png             # diagrama entidade-relacionamento
    └── der.mmd                     # fonte do diagrama (Mermaid)
```

## Como rodar o banco localmente

Pré-requisito: PostgreSQL 14 ou superior instalado.

```bash
cd database
./setup.sh ej_agenda          # cria o banco, aplica migrações e dados iniciais
./setup.sh ej_agenda_teste --test   # banco de teste + execução dos testes
```

Ou manualmente:

```bash
createdb ej_agenda
psql -d ej_agenda -f migrations/001_schema.sql
psql -d ej_agenda -f migrations/002_regras_agenda.sql
psql -d ej_agenda -f seeds/001_dados_iniciais.sql
```

Para hospedar de graça, os mesmos scripts podem ser executados no SQL Editor do **Neon** ou do **Supabase**.

## Como rodar a API (Entrega 2)

```bash
cd backend
cp .env.example .env              # ajuste DATABASE_URL e JWT_SECRET
npm install
npm run criar-admin -- "Nome do Empreendedor" email@exemplo.com "senha-forte"
npm run dev                       # API em http://localhost:3333/api
```

Testes (criam um banco de teste do zero; ajuste `TEST_DB_ADMIN_URL` se o seu PostgreSQL não estiver em `localhost:5433`):

```bash
TEST_DB_ADMIN_URL=postgres://postgres:senha@localhost:5432/postgres npm test
```

A lista completa de rotas está em [`docs/api.md`](docs/api.md).

## Como rodar o site (Entrega 3)

Com a API rodando na porta 3333:

```bash
cd frontend
npm install
npm run dev                       # http://localhost:5173  ·  painel em /painel
```

Para colocar no ar de graça, siga o [`docs/publicacao.md`](docs/publicacao.md).

## Principais regras implementadas no banco

- **Sem conflito de horário:** restrição `EXCLUDE USING gist` impede duas visitas ativas sobrepostas, mesmo com dois clientes agendando ao mesmo tempo.
- **Horário de atendimento:** segunda a sábado, 06h às 18h (configurável na tabela `horarios_atendimento`).
- **Bloqueios e obras:** dias de obra aprovada ou em andamento e períodos bloqueados não aceitam visitas.
- **Horários livres:** `SELECT * FROM fn_horarios_disponiveis('2026-12-01');` retorna as opções que o site mostra ao cliente.
- **Agenda unificada:** `SELECT * FROM vw_agenda;` junta visitas, obras e bloqueios para o calendário do painel.
- **Auditoria:** toda mudança de status de visita fica registrada em `visitas_historico`.

## Testes

```
T1  visita válida gravada                     T7  histórico de status registrado
T2  conflito de horário bloqueado             T8  bloqueio de agenda respeitado
T3  domingo bloqueado                         T9  dias de obra bloqueados para visitas
T4  fora do expediente bloqueado              T10 visão da agenda e resumo do painel
T5  cálculo de horários livres                T11 validação de telefone
T6  cancelamento libera a agenda
```

## Autor

Kauê Vitor Pereira Santos – [github.com/KxuePereira](https://github.com/KxuePereira)
