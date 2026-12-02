const app = require('./app');
const config = require('./config');

app.listen(config.port, () => {
  console.log(`API EJ Agenda rodando em http://localhost:${config.port}/api`);
});
