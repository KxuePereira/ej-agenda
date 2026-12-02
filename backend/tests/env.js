// Variáveis usadas nos testes (banco separado, criado do zero a cada execução)
process.env.TEST_DB_NAME = process.env.TEST_DB_NAME || 'ej_agenda_jest';
process.env.TEST_DB_ADMIN_URL = process.env.TEST_DB_ADMIN_URL || 'postgres://postgres@localhost:5433/postgres';
const base = new URL(process.env.TEST_DB_ADMIN_URL);
base.pathname = '/' + process.env.TEST_DB_NAME;
process.env.DATABASE_URL = base.toString();
process.env.JWT_SECRET = 'segredo-de-teste';
process.env.RATE_LIMIT_AGENDAMENTO = '1000';
process.env.RATE_LIMIT_LOGIN = '1000';
