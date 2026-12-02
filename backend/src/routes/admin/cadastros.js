const { Router } = require('express');
const db = require('../../db');
const { AppError, naoEncontrado } = require('../../errors');
const { z, id } = require('../../validacao');

const router = Router();

// ---- Clientes ----
router.get('/clientes', async (req, res) => {
  const { busca } = z.object({ busca: z.string().trim().max(80).optional() }).parse(req.query);
  const { rows } = await db.query(
    `SELECT c.id, c.nome, c.telefone, c.email, c.criado_em,
            (SELECT count(*)::int FROM visitas v WHERE v.cliente_id = c.id) AS total_visitas,
            (SELECT count(*)::int FROM obras o WHERE o.cliente_id = c.id)   AS total_obras
       FROM clientes c
      WHERE $1::text IS NULL OR c.nome ILIKE '%' || $1 || '%' OR c.telefone LIKE '%' || regexp_replace($1, '\\D', '', 'g') || '%'
      ORDER BY c.nome LIMIT 100`, [busca || null]);
  res.json(rows);
});

router.get('/clientes/:id', async (req, res) => {
  const idCli = id.parse(req.params.id);
  const { rows: [c] } = await db.query('SELECT * FROM clientes WHERE id = $1', [idCli]);
  if (!c) throw naoEncontrado('Cliente');
  const [{ rows: enderecos }, { rows: visitas }, { rows: obras }] = await Promise.all([
    db.query('SELECT * FROM enderecos WHERE cliente_id = $1 ORDER BY id', [idCli]),
    db.query(`SELECT v.id, v.inicio, v.status, s.nome AS servico FROM visitas v JOIN servicos s ON s.id = v.servico_id
               WHERE v.cliente_id = $1 ORDER BY v.inicio DESC`, [idCli]),
    db.query(`SELECT id, titulo, data_inicio, data_fim, status, valor_orcado, valor_recebido FROM obras
               WHERE cliente_id = $1 ORDER BY data_inicio DESC`, [idCli]),
  ]);
  res.json({ ...c, enderecos, visitas, obras });
});

router.patch('/clientes/:id', async (req, res) => {
  const idCli = id.parse(req.params.id);
  const d = z.object({
    nome: z.string().trim().min(2).max(120),
    email: z.string().trim().email().nullable(),
    observacoes: z.string().trim().max(2000).nullable(),
  }).partial().strict().parse(req.body);
  const chaves = Object.keys(d);
  if (!chaves.length) throw new AppError(400, 'Nada para atualizar');
  const { rows: [c] } = await db.query(
    `UPDATE clientes SET ${chaves.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${chaves.length + 1} RETURNING *`,
    [...chaves.map((k) => d[k]), idCli]);
  if (!c) throw naoEncontrado('Cliente');
  res.json(c);
});

// ---- Serviços ----
const schemaServico = z.object({
  nome: z.string().trim().min(2).max(80),
  descricao: z.string().trim().max(500).nullable(),
  ativo: z.boolean(),
  ordem: z.coerce.number().int().min(0).max(999),
});

router.get('/servicos', async (req, res) => {
  const { rows } = await db.query('SELECT * FROM servicos ORDER BY ordem, nome');
  res.json(rows);
});

router.post('/servicos', async (req, res) => {
  const d = schemaServico.partial({ descricao: true, ativo: true, ordem: true }).parse(req.body);
  const { rows: [s] } = await db.query(
    'INSERT INTO servicos (nome, descricao, ativo, ordem) VALUES ($1,$2,$3,$4) RETURNING *',
    [d.nome, d.descricao ?? null, d.ativo ?? true, d.ordem ?? 0]);
  res.status(201).json(s);
});

router.patch('/servicos/:id', async (req, res) => {
  const idSrv = id.parse(req.params.id);
  const d = schemaServico.partial().strict().parse(req.body);
  const chaves = Object.keys(d);
  if (!chaves.length) throw new AppError(400, 'Nada para atualizar');
  const { rows: [s] } = await db.query(
    `UPDATE servicos SET ${chaves.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = $${chaves.length + 1} RETURNING *`,
    [...chaves.map((k) => d[k]), idSrv]);
  if (!s) throw naoEncontrado('Serviço');
  res.json(s);
});

// ---- Configurações da empresa e horários ----
router.get('/config', async (req, res) => {
  const { rows: [empresa] } = await db.query('SELECT * FROM empresa WHERE id = 1');
  const { rows: horarios } = await db.query(
    `SELECT dia_semana, to_char(hora_inicio,'HH24:MI') AS hora_inicio, to_char(hora_fim,'HH24:MI') AS hora_fim, ativo
       FROM horarios_atendimento ORDER BY dia_semana`);
  res.json({ empresa, horarios });
});

router.patch('/config/empresa', async (req, res) => {
  const d = z.object({
    nome: z.string().trim().min(2).max(120),
    whatsapp: z.preprocess((v) => (typeof v === 'string' ? v.replace(/\D/g, '') : v), z.string().regex(/^\d{10,13}$/).nullable()),
    email: z.string().trim().email().nullable(),
    regiao_atendimento: z.string().trim().max(500).nullable(),
    duracao_visita_min: z.coerce.number().int().min(15).max(480),
    intervalo_slots_min: z.coerce.number().int().min(15).max(240),
    antecedencia_min_horas: z.coerce.number().int().min(0).max(168),
  }).partial().strict().parse(req.body);
  const chaves = Object.keys(d);
  if (!chaves.length) throw new AppError(400, 'Nada para atualizar');
  const { rows: [e] } = await db.query(
    `UPDATE empresa SET ${chaves.map((k, i) => `${k} = $${i + 1}`).join(', ')} WHERE id = 1 RETURNING *`,
    chaves.map((k) => d[k]));
  res.json(e);
});

const hora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:MM');
router.put('/config/horarios', async (req, res) => {
  const lista = z.array(z.object({
    dia_semana: z.number().int().min(0).max(6),
    hora_inicio: hora,
    hora_fim: hora,
    ativo: z.boolean(),
  }).refine((h) => h.hora_fim > h.hora_inicio, 'hora_fim deve ser depois de hora_inicio')).min(1).max(7).parse(req.body);

  await db.transacao(async (c) => {
    for (const h of lista) {
      await c.query(
        `INSERT INTO horarios_atendimento (dia_semana, hora_inicio, hora_fim, ativo) VALUES ($1,$2,$3,$4)
         ON CONFLICT (dia_semana) DO UPDATE SET hora_inicio = EXCLUDED.hora_inicio, hora_fim = EXCLUDED.hora_fim, ativo = EXCLUDED.ativo`,
        [h.dia_semana, h.hora_inicio, h.hora_fim, h.ativo]);
    }
  });
  const { rows } = await db.query(
    `SELECT dia_semana, to_char(hora_inicio,'HH24:MI') AS hora_inicio, to_char(hora_fim,'HH24:MI') AS hora_fim, ativo
       FROM horarios_atendimento ORDER BY dia_semana`);
  res.json(rows);
});

module.exports = router;
