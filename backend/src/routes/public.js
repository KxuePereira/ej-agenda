const { Router } = require('express');
const rateLimit = require('express-rate-limit');
const db = require('../db');
const { AppError } = require('../errors');
const { z, id, dataISO, dataHora, telefone, endereco } = require('../validacao');

const router = Router();

// Dados públicos da empresa e horários de atendimento
router.get('/empresa', async (req, res) => {
  const { rows: [empresa] } = await db.query(
    `SELECT nome, whatsapp, email, regiao_atendimento, duracao_visita_min FROM empresa WHERE id = 1`);
  const { rows: horarios } = await db.query(
    `SELECT dia_semana, to_char(hora_inicio,'HH24:MI') AS hora_inicio, to_char(hora_fim,'HH24:MI') AS hora_fim
       FROM horarios_atendimento WHERE ativo ORDER BY dia_semana`);
  res.json({ ...empresa, horarios });
});

// Serviços ativos
router.get('/servicos', async (req, res) => {
  const { rows } = await db.query(
    `SELECT id, nome, descricao FROM servicos WHERE ativo ORDER BY ordem, nome`);
  res.json(rows);
});

// Horários livres para visita em uma data
router.get('/horarios-disponiveis', async (req, res) => {
  const { data } = z.object({ data: dataISO }).parse(req.query);
  const { rows } = await db.query(
    `SELECT inicio, fim, to_char(inicio AT TIME ZONE 'America/Sao_Paulo','HH24:MI') AS hora
       FROM fn_horarios_disponiveis($1::date) ORDER BY inicio`, [data]);
  res.json({ data, horarios: rows });
});

// Dias com pelo menos um horário livre em um período (para o calendário do site)
router.get('/dias-disponiveis', async (req, res) => {
  const { inicio, fim } = z.object({ inicio: dataISO, fim: dataISO }).parse(req.query);
  const { rows } = await db.query(
    `SELECT to_char(d,'YYYY-MM-DD') AS data, (SELECT count(*)::int FROM fn_horarios_disponiveis(d::date)) AS livres
       FROM generate_series($1::date, LEAST($2::date, $1::date + 62), interval '1 day') d`, [inicio, fim]);
  res.json(rows.filter((r) => r.livres > 0));
});

// Solicitação de visita pelo cliente
const limiteAgendamento = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.RATE_LIMIT_AGENDAMENTO) || 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { erro: 'Muitas solicitações. Tente novamente em alguns minutos.' },
});

const schemaAgendamento = z.object({
  servico_id: id,
  inicio: dataHora,
  descricao: z.string().trim().max(2000).optional(),
  cliente: z.object({
    nome: z.string().trim().min(2).max(120),
    telefone,
    email: z.string().trim().email().max(160).optional(),
  }),
  endereco,
  site: z.string().max(0).optional(), // campo isca anti-robô: deve vir vazio
});

router.post('/agendamentos', limiteAgendamento, async (req, res) => {
  const dados = schemaAgendamento.parse(req.body);

  const visita = await db.transacao(async (c) => {
    const { rows: [srv] } = await c.query('SELECT id, nome FROM servicos WHERE id = $1 AND ativo', [dados.servico_id]);
    if (!srv) throw new AppError(400, 'Serviço inválido');

    // O horário precisa ser um dos horários oferecidos (respeita antecedência e grade)
    const { rows: [slot] } = await c.query(
      `SELECT inicio, fim FROM fn_horarios_disponiveis(($1::timestamptz AT TIME ZONE 'America/Sao_Paulo')::date)
        WHERE inicio = $1::timestamptz`, [dados.inicio]);
    if (!slot) throw new AppError(409, 'Horário indisponível: escolha um dos horários livres');

    const { rows: [cli] } = await c.query(
      `INSERT INTO clientes (nome, telefone, email) VALUES ($1, $2, $3)
       ON CONFLICT (telefone) DO UPDATE SET nome = EXCLUDED.nome, email = COALESCE(EXCLUDED.email, clientes.email)
       RETURNING id`, [dados.cliente.nome, dados.cliente.telefone, dados.cliente.email ?? null]);

    const e = dados.endereco;
    const { rows: [end] } = await c.query(
      `INSERT INTO enderecos (cliente_id, cep, logradouro, numero, complemento, bairro, cidade, uf, zona_norte, referencia)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
      [cli.id, e.cep ?? null, e.logradouro, e.numero, e.complemento ?? null, e.bairro, e.cidade, e.uf, e.zona_norte, e.referencia ?? null]);

    const { rows: [v] } = await c.query(
      `INSERT INTO visitas (cliente_id, endereco_id, servico_id, inicio, fim, descricao_cliente)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id, inicio, fim, status`,
      [cli.id, end.id, srv.id, slot.inicio, slot.fim, dados.descricao ?? null]);
    return { ...v, servico: srv.nome };
  });

  res.status(201).json({
    mensagem: 'Solicitação recebida! Você receberá a confirmação pelo WhatsApp.',
    visita,
  });
});

module.exports = router;
