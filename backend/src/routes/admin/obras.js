const { Router } = require('express');
const db = require('../../db');
const { AppError, naoEncontrado } = require('../../errors');
const { z, id, dataISO } = require('../../validacao');

const router = Router();

const SELECT_OBRA = `
  SELECT o.id, o.titulo, o.descricao, o.data_inicio, o.data_fim, o.bloqueia_agenda,
         o.valor_orcado, o.valor_recebido,
         GREATEST(COALESCE(o.valor_orcado,0) - o.valor_recebido, 0) AS valor_a_receber,
         o.status, o.observacoes, o.visita_id, o.criado_em, o.atualizado_em,
         json_build_object('id', s.id, 'nome', s.nome) AS servico,
         json_build_object('id', c.id, 'nome', c.nome, 'telefone', c.telefone) AS cliente,
         json_build_object('id', e.id, 'logradouro', e.logradouro, 'numero', e.numero, 'bairro', e.bairro, 'cidade', e.cidade) AS endereco
    FROM obras o
    JOIN servicos s  ON s.id = o.servico_id
    JOIN clientes c  ON c.id = o.cliente_id
    JOIN enderecos e ON e.id = o.endereco_id`;

const STATUS = ['orcamento', 'aprovada', 'em_andamento', 'concluida', 'cancelada'];

async function buscar(idObra) {
  const { rows: [o] } = await db.query(`${SELECT_OBRA} WHERE o.id = $1`, [idObra]);
  if (!o) throw naoEncontrado('Obra');
  return o;
}

// Visitas ativas que caem nos dias da obra (aviso para o empreendedor remarcar)
async function visitasEmConflito(o) {
  if (!o.bloqueia_agenda || !['aprovada', 'em_andamento'].includes(o.status)) return [];
  const { rows } = await db.query(
    `SELECT v.id, v.inicio, c.nome AS cliente FROM visitas v JOIN clientes c ON c.id = v.cliente_id
      WHERE v.status IN ('solicitada','confirmada')
        AND (v.inicio AT TIME ZONE 'America/Sao_Paulo')::date BETWEEN $1::date AND $2::date
      ORDER BY v.inicio`, [o.data_inicio, o.data_fim]);
  return rows;
}

const campos = {
  titulo: z.string().trim().min(3).max(140),
  descricao: z.string().trim().max(4000).nullable(),
  data_inicio: dataISO,
  data_fim: dataISO,
  bloqueia_agenda: z.boolean(),
  valor_orcado: z.coerce.number().nonnegative().nullable(),
  status: z.enum(STATUS),
  observacoes: z.string().trim().max(4000).nullable(),
};

router.get('/', async (req, res) => {
  const f = z.object({ status: z.enum(STATUS).optional(), cliente_id: id.optional() }).parse(req.query);
  const cond = []; const params = [];
  if (f.status) { params.push(f.status); cond.push(`o.status = $${params.length}`); }
  if (f.cliente_id) { params.push(f.cliente_id); cond.push(`o.cliente_id = $${params.length}`); }
  const { rows } = await db.query(
    `${SELECT_OBRA} ${cond.length ? 'WHERE ' + cond.join(' AND ') : ''} ORDER BY o.data_inicio DESC`, params);
  res.json(rows);
});

router.get('/:id', async (req, res) => res.json(await buscar(id.parse(req.params.id))));

// Criar obra. Se vier visita_id, cliente/endereço/serviço são copiados da visita.
router.post('/', async (req, res) => {
  const d = z.object({
    visita_id: id.optional(),
    cliente_id: id.optional(),
    endereco_id: id.optional(),
    servico_id: id.optional(),
    titulo: campos.titulo,
    descricao: campos.descricao.optional(),
    data_inicio: campos.data_inicio,
    data_fim: campos.data_fim,
    bloqueia_agenda: campos.bloqueia_agenda.default(true),
    valor_orcado: campos.valor_orcado.optional(),
    status: campos.status.default('orcamento'),
    observacoes: campos.observacoes.optional(),
  }).parse(req.body);

  if (d.data_fim < d.data_inicio) throw new AppError(400, 'A data de fim não pode ser antes da data de início');

  if (d.visita_id) {
    const { rows: [v] } = await db.query('SELECT cliente_id, endereco_id, servico_id FROM visitas WHERE id = $1', [d.visita_id]);
    if (!v) throw naoEncontrado('Visita');
    Object.assign(d, { cliente_id: v.cliente_id, endereco_id: v.endereco_id, servico_id: v.servico_id });
  }
  if (!d.cliente_id || !d.endereco_id || !d.servico_id) {
    throw new AppError(400, 'Informe visita_id ou cliente_id, endereco_id e servico_id');
  }
  const { rows: [end] } = await db.query('SELECT 1 FROM enderecos WHERE id = $1 AND cliente_id = $2', [d.endereco_id, d.cliente_id]);
  if (!end) throw new AppError(400, 'O endereço não pertence a este cliente');

  const { rows: [nova] } = await db.query(
    `INSERT INTO obras (cliente_id, endereco_id, servico_id, visita_id, titulo, descricao, data_inicio, data_fim,
                        bloqueia_agenda, valor_orcado, status, observacoes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id`,
    [d.cliente_id, d.endereco_id, d.servico_id, d.visita_id ?? null, d.titulo, d.descricao ?? null, d.data_inicio,
     d.data_fim, d.bloqueia_agenda, d.valor_orcado ?? null, d.status, d.observacoes ?? null]);
  const obra = await buscar(nova.id);
  res.status(201).json({ ...obra, visitas_em_conflito: await visitasEmConflito(obra) });
});

// Atualização parcial
router.patch('/:id', async (req, res) => {
  const idObra = id.parse(req.params.id);
  const d = z.object(campos).partial().strict().parse(req.body);
  const atual = await buscar(idObra);
  const ini = d.data_inicio ?? atual.data_inicio;
  const fim = d.data_fim ?? atual.data_fim;
  if (fim < ini) throw new AppError(400, 'A data de fim não pode ser antes da data de início');

  const chaves = Object.keys(d);
  if (chaves.length) {
    const sets = chaves.map((k, i) => `${k} = $${i + 1}`).join(', ');
    await db.query(`UPDATE obras SET ${sets} WHERE id = $${chaves.length + 1}`, [...chaves.map((k) => d[k]), idObra]);
  }
  const obra = await buscar(idObra);
  res.json({ ...obra, visitas_em_conflito: await visitasEmConflito(obra) });
});

// Registrar um pagamento recebido
router.post('/:id/pagamentos', async (req, res) => {
  const idObra = id.parse(req.params.id);
  const { valor } = z.object({ valor: z.coerce.number().positive() }).parse(req.body);
  await buscar(idObra);
  await db.query('UPDATE obras SET valor_recebido = valor_recebido + $1 WHERE id = $2', [valor, idObra]);
  res.json(await buscar(idObra));
});

module.exports = router;
