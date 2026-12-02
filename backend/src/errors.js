/** Erro de aplicação com código HTTP. */
class AppError extends Error {
  constructor(status, mensagem, detalhes) {
    super(mensagem);
    this.status = status;
    this.detalhes = detalhes;
  }
}

const naoEncontrado = (o = 'Registro') => new AppError(404, `${o} não encontrado`);

module.exports = { AppError, naoEncontrado };
