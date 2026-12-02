const jwt = require('jsonwebtoken');
const config = require('../config');
const { AppError } = require('../errors');

/** Exige um token JWT válido no cabeçalho Authorization: Bearer <token>. */
module.exports = function autenticar(req, res, next) {
  const [tipo, token] = (req.headers.authorization || '').split(' ');
  if (tipo !== 'Bearer' || !token) throw new AppError(401, 'Faça login para acessar o painel');
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    req.usuario = { id: Number(payload.sub), nome: payload.nome, email: payload.email };
    next();
  } catch {
    throw new AppError(401, 'Sessão expirada ou inválida. Faça login novamente');
  }
};
