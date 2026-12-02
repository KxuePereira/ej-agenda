const { Router } = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const db = require('../db');
const config = require('../config');
const autenticar = require('../middleware/auth');
const { AppError } = require('../errors');
const { z } = require('../validacao');

const router = Router();

const limiteLogin = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: Number(process.env.RATE_LIMIT_LOGIN) || 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { erro: 'Muitas tentativas de login. Aguarde alguns minutos.' },
});

router.post('/login', limiteLogin, async (req, res) => {
  const { email, senha } = z.object({ email: z.string().trim().toLowerCase().email(), senha: z.string().min(1) }).parse(req.body);
  const { rows: [u] } = await db.query(
    'SELECT id, nome, email, senha_hash FROM usuarios WHERE email = $1 AND ativo', [email]);
  // Mesma mensagem para e-mail ou senha errados (não revela qual dos dois)
  if (!u || !(await bcrypt.compare(senha, u.senha_hash))) throw new AppError(401, 'E-mail ou senha incorretos');

  const token = jwt.sign({ sub: String(u.id), nome: u.nome, email: u.email }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });
  res.json({ token, usuario: { id: u.id, nome: u.nome, email: u.email } });
});

router.get('/me', autenticar, (req, res) => res.json(req.usuario));

router.patch('/senha', autenticar, async (req, res) => {
  const { senha_atual, nova_senha } = z.object({
    senha_atual: z.string().min(1),
    nova_senha: z.string().min(8, 'A nova senha precisa ter pelo menos 8 caracteres'),
  }).parse(req.body);
  const { rows: [u] } = await db.query('SELECT senha_hash FROM usuarios WHERE id = $1', [req.usuario.id]);
  if (!u || !(await bcrypt.compare(senha_atual, u.senha_hash))) throw new AppError(400, 'Senha atual incorreta');
  await db.query('UPDATE usuarios SET senha_hash = $1 WHERE id = $2', [await bcrypt.hash(nova_senha, 10), req.usuario.id]);
  res.json({ mensagem: 'Senha alterada com sucesso' });
});

module.exports = router;
