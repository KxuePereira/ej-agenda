const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const config = require('./config');
const db = require('./db');
const errorHandler = require('./middleware/errorHandler');

const app = express();
app.set('trust proxy', 1); // necessário atrás do proxy do Render para o rate limit
app.use(helmet());
app.use(cors({ origin: config.corsOrigin.includes('*') ? true : config.corsOrigin }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/saude', async (req, res) => {
  await db.query('SELECT 1');
  res.json({ status: 'ok' });
});

app.use('/api', require('./routes/public'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/admin', require('./routes/admin'));

app.use((req, res) => res.status(404).json({ erro: 'Rota não encontrada' }));
app.use(errorHandler);

module.exports = app;
