# Documentação da API – EJ Agenda (Entrega 2: Back-end)

Base: `http://localhost:3333/api`. Todas as respostas são JSON. Datas com hora usam ISO 8601 com fuso (ex.: `2026-12-07T08:00:00-03:00`), e datas simples usam `AAAA-MM-DD`.

Erros seguem o formato `{ "erro": "mensagem", "detalhes": ... }`:

| Código | Quando acontece |
|---|---|
| 400 | Dados inválidos (o campo com problema vem em `detalhes`) |
| 401 | Sem login ou token expirado |
| 404 | Registro não encontrado |
| 409 | Horário indisponível ou registro duplicado |
| 422 | Mudança de status não permitida |

---

## Rotas públicas (site do cliente)

| Método | Rota | Descrição |
|---|---|---|
| GET | `/saude` | Verifica se a API e o banco estão no ar |
| GET | `/empresa` | Nome, WhatsApp, região e horários de atendimento |
| GET | `/servicos` | Serviços ativos |
| GET | `/horarios-disponiveis?data=2026-12-07` | Horários livres para visita no dia |
| GET | `/dias-disponiveis?inicio=2026-12-01&fim=2026-12-31` | Dias com pelo menos um horário livre (máx. 62 dias) |
| POST | `/agendamentos` | Cliente solicita uma visita (limite de 10 pedidos a cada 15 min por IP) |

**Exemplo – POST `/agendamentos`**
```json
{
  "servico_id": 1,
  "inicio": "2026-12-07T08:00:00-03:00",
  "descricao": "Pintar sala e quarto",
  "cliente": { "nome": "Maria Souza", "telefone": "(11) 98888-7777" },
  "endereco": { "cep": "02011-000", "logradouro": "Rua Exemplo", "numero": "100", "bairro": "Santana" }
}
```
Resposta `201`: `{ "mensagem": "...", "visita": { "id": 1, "status": "solicitada", ... } }`.
O `inicio` precisa ser um dos horários devolvidos por `/horarios-disponiveis`. Caso contrário, a resposta é `409`.

---

## Autenticação

| Método | Rota | Descrição |
|---|---|---|
| POST | `/auth/login` | `{ email, senha }` → `{ token, usuario }` |
| GET | `/auth/me` | Dados do usuário logado |
| PATCH | `/auth/senha` | `{ senha_atual, nova_senha }` (mín. 8 caracteres) |

Nas rotas do painel, envie o cabeçalho `Authorization: Bearer <token>`.

---

## Painel do empreendedor (`/admin`, exige login)

### Visitas
| Método | Rota | Descrição |
|---|---|---|
| GET | `/admin/visitas?status=&de=&ate=&cliente_id=&pagina=` | Lista paginada com filtros |
| GET | `/admin/visitas/:id` | Detalhe com histórico de status |
| PATCH | `/admin/visitas/:id/status` | `{ status, motivo? }` |
| PATCH | `/admin/visitas/:id/remarcar` | `{ inicio }` (o banco valida conflitos) |
| PATCH | `/admin/visitas/:id` | `{ observacao_interna }` |

Mudanças de status permitidas:
`solicitada → confirmada | recusada | cancelada` · `confirmada → realizada | cancelada`

### Obras
| Método | Rota | Descrição |
|---|---|---|
| GET | `/admin/obras?status=&cliente_id=` | Lista |
| GET | `/admin/obras/:id` | Detalhe com valor a receber |
| POST | `/admin/obras` | Cria a obra. Com `visita_id`, copia cliente, endereço e serviço da visita |
| PATCH | `/admin/obras/:id` | Atualização parcial (título, datas, valor, status...) |
| POST | `/admin/obras/:id/pagamentos` | `{ valor }`: soma ao valor recebido |

Ao criar ou alterar uma obra que bloqueia a agenda, a resposta traz `visitas_em_conflito`, para o empreendedor remarcar essas visitas.

### Agenda e bloqueios
| Método | Rota | Descrição |
|---|---|---|
| GET | `/admin/agenda?de=&ate=` | Visitas, obras e bloqueios no período (para o calendário) |
| GET | `/admin/resumo` | Indicadores e a agenda de hoje |
| GET | `/admin/bloqueios` | Bloqueios futuros |
| POST | `/admin/bloqueios` | `{ inicio, fim, motivo? }` |
| DELETE | `/admin/bloqueios/:id` | Remove o bloqueio |

### Cadastros e configurações
| Método | Rota | Descrição |
|---|---|---|
| GET | `/admin/clientes?busca=` | Busca por nome ou telefone |
| GET | `/admin/clientes/:id` | Cliente com endereços, visitas e obras |
| PATCH | `/admin/clientes/:id` | `{ nome?, email?, observacoes? }` |
| GET / POST | `/admin/servicos` | Lista ou cria serviço |
| PATCH | `/admin/servicos/:id` | Edita ou desativa (`ativo: false`) |
| GET | `/admin/config` | Dados da empresa e horários |
| PATCH | `/admin/config/empresa` | WhatsApp, duração da visita, antecedência mínima... |
| PUT | `/admin/config/horarios` | Lista de `{ dia_semana, hora_inicio, hora_fim, ativo }` |

---

## Segurança implementada
- Senhas com **bcrypt**. Login com **JWT** que expira em 8 h.
- **Rate limit** no login e no agendamento, contra abuso e robôs. O agendamento também tem um campo-isca anti-spam.
- **Helmet** (cabeçalhos HTTP seguros) e **CORS** restrito ao endereço do front-end.
- Toda entrada é validada com **Zod**, e todas as consultas usam parâmetros, o que protege contra SQL injection.
- As regras críticas (conflito de horário e expediente) ficam também no banco. Nem um erro no código consegue gerar dois agendamentos no mesmo horário.
