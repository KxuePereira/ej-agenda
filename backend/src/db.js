const { Pool, types } = require('pg');
const config = require('./config');

// NUMERIC (valores em R$) chega como string no pg; convertemos para número.
types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v)));
// BIGINT (ex.: count) vira número – os valores do sistema cabem com folga.
types.setTypeParser(20, (v) => (v === null ? null : parseInt(v, 10)));
// DATE chega como texto "AAAA-MM-DD" (sem conversão de fuso).
types.setTypeParser(1082, (v) => v);

const pool = new Pool({
  connectionString: config.databaseUrl,
  ssl: config.databaseSsl ? { rejectUnauthorized: false } : false,
  options: `-c timezone=${config.fusoHorario}`,
  max: 10,
});

/** Executa uma consulta simples. */
const query = (texto, params) => pool.query(texto, params);

/** Executa várias consultas em uma única transação. */
async function transacao(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const resultado = await fn(client);
    await client.query('COMMIT');
    return resultado;
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

module.exports = { pool, query, transacao };
