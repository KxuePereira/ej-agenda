const { Router } = require('express');
const db = require('../../db');
const { AppError, naoEncontrado } = require('../../errors');
const { z, id, dataISO, dataHora } = require('../../validacao');

const router = Router();

// Agenda unificada (visitas, obras e bloqueios) em um período: ?de=2026-12-01&ate=2026-12-31
router.get('/agenda', async (req, res) => {
  const { de, ate } = z.object({ de: dataISO, ate: dataISO }).parse(req.query);
  const { rows } = await db.query(
    `SELECT * FROM vw_agenda
      WHERE tstzrange(inicio, fim, '[)') &&
            tstzrange(($1::date)::timestamp AT TIME ZONE 'America/Sao_Paulo',
                      ($2::date + 1)::timestamp AT TIME ZONE 'America/Sao_Paulo', '[)')
      ORDER BY inicio`, [de, ate]);
  res.json(rows);
});

// Indicadores do painel
router.get('/resumo', async (req, res) => {
  const { rows: [r] } = await db.query('SELECT * FROM vw_resumo_painel');
  const { rows: hoje } = await db.query(
    `SELECT * FROM vw_agenda
      WHERE tstzrange(inicio, fim, '[)') && tstzrange(date_trunc('day', now()), date_trunc('day', now()) + interval '1 day', '[)')
      ORDER BY inicio`);
  res.json({ ...r, agenda_de_hoje: hoje });
});

// ---- Bloqueios ----
router.get('/bloqueios', async (req, res) => {
  const { rows } = await db.query(`SELECT * FROM bloqueios WHERE fim >= now() ORDER BY inicio`);
  res.json(rows);
});

router.post('/bloqueios', async (req, res) => {
  const d = z.object({ inicio: dataHora, fim: dataHora, motivo: z.string().trim().max(160).optional() }).parse(req.body);
  if (new Date(d.fim) <= new Date(d.inicio)) throw new AppError(400, 'O fim do bloqueio precisa ser depois do início');
  const { rows: [b] } = await db.query(
    'INSERT INTO bloqueios (inicio, fim, motivo) VALUES ($1, $2, $3) RETURNING *', [d.inicio, d.fim, d.motivo ?? null]);
  const { rows: conflitos } = await db.query(
    `SELECT v.id, v.inicio, c.nome AS cliente FROM visitas v JOIN clientes c ON c.id = v.cliente_id
      WHERE v.status IN ('solicitada','confirmada') AND tstzrange(v.inicio, v.fim) && tstzrange($1::timestamptz, $2::timestamptz)`,
    [d.inicio, d.fim]);
  res.status(201).json({ ...b, visitas_em_conflito: conflitos });
});

router.delete('/bloqueios/:id', async (req, res) => {
  const { rowCount } = await db.query('DELETE FROM bloqueios WHERE id = $1', [id.parse(req.params.id)]);
  if (!rowCount) throw naoEncontrado('Bloqueio');
  res.status(204).end();
});

module.exports = router;
