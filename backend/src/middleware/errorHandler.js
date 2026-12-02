const { ZodError } = require('zod');
const { AppError } = require('../errors');

// Traduz erros do PostgreSQL e da validação em respostas HTTP claras.
// eslint-disable-next-line no-unused-vars
module.exports = function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({ erro: err.message, detalhes: err.detalhes });
  }
  if (err instanceof ZodError) {
    return res.status(400).json({
      erro: 'Dados inválidos',
      detalhes: err.issues.map((i) => ({ campo: i.path.join('.'), mensagem: i.message })),
    });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ erro: 'JSON inválido no corpo da requisição' });
  }
  switch (err.code) {
    case 'P0001': // RAISE EXCEPTION das regras da agenda
      return res.status(409).json({ erro: err.message.replace(/^Horário indisponível: /, 'Horário indisponível: ') });
    case '23P01': // EXCLUDE: visitas sobrepostas
      return res.status(409).json({ erro: 'Horário indisponível: já existe uma visita neste horário' });
    case '23505':
      return res.status(409).json({ erro: 'Registro duplicado', detalhes: err.detail });
    case '23503':
      return res.status(400).json({ erro: 'Referência inválida', detalhes: err.detail });
    case '23514':
      return res.status(400).json({ erro: 'Valor fora das regras do banco', detalhes: err.constraint });
    case '22P02':
    case '22007':
    case '22008':
      return res.status(400).json({ erro: 'Formato de dado inválido' });
    default:
      console.error(err);
      return res.status(500).json({ erro: 'Erro interno do servidor' });
  }
};
