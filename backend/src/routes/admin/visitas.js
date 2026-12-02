const { Router } = require('express');
const db = require('../../db');
const { AppError, naoEncontrado } = require('../../errors');
const { z, id, dataISO, dataHora } = require('../../validacao');

const router = Router();

const SELECT_VISITA = `
  SELECT v.id, v.inicio, v.fim, v.status, v.descricao_cliente, v.observacao_interna, v.motivo_cancelamento,
         v.criado_em, v.atualizado_em,
         json_build_object('id', s.id, 'nome', s.nome) AS servico,
         json_build_object('id', c.id, 'nome', c.nome, 'telefone', c.telefone, 'email', c.email) AS cliente,
         json_build_object('id', e.id, 'cep', e.cep, 'logradouro', e.logradouro, 'numero', e.numero,
                           'complemento', e.complemento, 'bairro', e.bairro, 'cidade', e.cidade, 'uf', e.uf,
                           'zona_norte', e.zona_norte, 'referencia', e.referencia) AS endereco
    FROM visitas v
    JOIN servicos s  ON s.id = v.servico_id
    JOIN clientes c  ON c.id = v.cliente_id
    JOIN enderecos e ON e.id = v.endereco_id`;

// Transições de status permitidas
const TRANSICOES = {
  solicitada: ['confirmada', 'recusada', 'cancelada'],
  confirmada: ['realizada', 'cancelada'],
  realizada: [],
  cancelada: [],
  recusada: [],
};

async function buscar(idVisita, c = db) {
  const { rows: [v] } = await c.query(`${SELECT_VISITA} WHERE v.id = $1`, [idVisita]);
  if (!v) throw naoEncontrado('Visita');
  return v;
}

// Lista com filtros: ?status=solicitada&de=2026-12-01&ate=2026-12-31&cliente_id=1&pagina=1
router.get('/', async (req, res) => {
  const f = z.object({
    status: z.enum(['solicitada', 'confirmada', 'realizada', 'cancelada', 'recusada']).optional(),
    de: dataISO.optional(),
    ate: dataISO.optional(),
    cliente_id: id.optional(),
    pagina: z.coerce.number().int().min(1).default(1),
    por_pagina: z.coerce.number().int().min(1).max(100).default(20),
  }).parse(req.query);

  const cond = [];
  const params = [];
  if (f.status) { params.push(f.status); cond.push(`v.status = $${params.length}`); }
  if (f.de) { params.push(f.de); cond.push(`v.inicio >= ($${params.length}::date)::timestamp AT TIME ZONE 'America/Sao_Paulo'`); }
  if (f.ate) { params.push(f.ate); cond.push(`v.inicio < (($${params.length}::date + 1))::timestamp AT TIME ZONE 'America/Sao_Paulo'`); }
  if (f.cliente_id) { params.push(f.cliente_id); cond.push(`v.cliente_id = $${params.length}`); }
  const where = cond.length ? `WHERE ${cond.join(' AND ')}` : '';

  const { rows: [{ total }] } = await db.query(`SELECT count(*)::int AS total FROM visitas v ${where}`, params);
  params.push(f.por_pagina, (f.pagina - 1) * f.por_pagina);
  const { rows } = await db.query(
    `${SELECT_VISITA} ${where} ORDER BY v.inicio LIMIT $${params.length - 1} OFFSET $${params.length}`, params);
  res.json({ total, pagina: f.pagina, por_pagina: f.por_pagina, itens: rows });
});

router.get('/:id', async (req, res) => {
  const visita = await buscar(id.parse(req.params.id));
  const { rows: historico } = await db.query(
    'SELECT status_de, status_para, alterado_em FROM visitas_historico WHERE visita_id = $1 ORDER BY alterado_em, id', [visita.id]);
  res.json({ ...visita, historico });
});

// Mudar status: confirmar, recusar, cancelar, marcar como realizada
router.patch('/:id/status', async (req, res) => {
  const idVisita = id.parse(req.params.id);
  const { status, motivo } = z.object({
    status: z.enum(['confirmada', 'realizada', 'cancelada', 'recusada']),
    motivo: z.string().trim().max(500).optional(),
  }).parse(req.body);

  const atual = await buscar(idVisita);
  if (!TRANSICOES[atual.status].includes(status)) {
    throw new AppError(422, `Não é possível mudar de "${atual.status}" para "${status}"`);
  }
  await db.query(
    `UPDATE visitas SET status = $1, motivo_cancelamento = COALESCE($2, motivo_cancelamento) WHERE id = $3`,
    [status, ['cancelada', 'recusada'].includes(status) ? (motivo ?? null) : null, idVisita]);
  res.json(await buscar(idVisita));
});

// Remarcar para outro horário (o banco valida conflitos e expediente)
router.patch('/:id/remarcar', async (req, res) => {
  const idVisita = id.parse(req.params.id);
  const { inicio } = z.object({ inicio: dataHora }).parse(req.body);
  const atual = await buscar(idVisita);
  if (!['solicitada', 'confirmada'].includes(atual.status)) {
    throw new AppError(422, 'Só é possível remarcar visitas solicitadas ou confirmadas');
  }
  await db.query(
    `UPDATE visitas SET inicio = $1::timestamptz,
            fim = $1::timestamptz + make_interval(mins => (SELECT duracao_visita_min FROM empresa WHERE id = 1))
      WHERE id = $2`, [inicio, idVisita]);
  res.json(await buscar(idVisita));
});

// Anotações internas
router.patch('/:id', async (req, res) => {
  const idVisita = id.parse(req.params.id);
  const { observacao_interna } = z.object({ observacao_interna: z.string().trim().max(2000).nullable() }).parse(req.body);
  await buscar(idVisita);
  await db.query('UPDATE visitas SET observacao_interna = $1 WHERE id = $2', [observacao_interna, idVisita]);
  res.json(await buscar(idVisita));
});

module.exports = router;
