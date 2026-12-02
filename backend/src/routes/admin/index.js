const { Router } = require('express');
const autenticar = require('../../middleware/auth');

const router = Router();
router.use(autenticar);              // todas as rotas do painel exigem login
router.use('/visitas', require('./visitas'));
router.use('/obras', require('./obras'));
router.use('/', require('./agenda'));
router.use('/', require('./cadastros'));

module.exports = router;
