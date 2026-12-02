// Cria um banco de teste limpo e aplica as migrações e dados iniciais da Entrega 1.
const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const bcrypt = require('bcryptjs');
require('./env');

module.exports = async () => {
  const admin = new Client({ connectionString: process.env.TEST_DB_ADMIN_URL });
  await admin.connect();
  await admin.query(`DROP DATABASE IF EXISTS ${process.env.TEST_DB_NAME} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${process.env.TEST_DB_NAME}`);
  await admin.end();

  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const dir = path.join(__dirname, '..', '..', 'database');
  for (const f of ['migrations/001_schema.sql', 'migrations/002_regras_agenda.sql', 'seeds/001_dados_iniciais.sql']) {
    await db.query(fs.readFileSync(path.join(dir, f), 'utf8'));
  }
  await db.query('INSERT INTO usuarios (nome, email, senha_hash) VALUES ($1, $2, $3)',
    ['Admin Teste', 'admin@ej.com', await bcrypt.hash('senha-forte-123', 10)]);
  await db.end();
};
