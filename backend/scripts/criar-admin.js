// Cria (ou atualiza a senha de) o usuário do painel.
// Uso: npm run criar-admin -- "Nome" email@exemplo.com "senha-forte"
const bcrypt = require('bcryptjs');
const db = require('../src/db');

(async () => {
  const [nome, email, senha] = process.argv.slice(2);
  if (!nome || !email || !senha || senha.length < 8) {
    console.error('Uso: npm run criar-admin -- "Nome" email@exemplo.com "senha com 8+ caracteres"');
    process.exit(1);
  }
  const hash = await bcrypt.hash(senha, 10);
  const { rows: [u] } = await db.query(
    `INSERT INTO usuarios (nome, email, senha_hash) VALUES ($1, lower($2), $3)
     ON CONFLICT (email) DO UPDATE SET nome = EXCLUDED.nome, senha_hash = EXCLUDED.senha_hash, ativo = TRUE
     RETURNING id, nome, email`, [nome, email, hash]);
  console.log('Usuário pronto:', u);
  await db.pool.end();
})().catch((e) => { console.error(e.message); process.exit(1); });
