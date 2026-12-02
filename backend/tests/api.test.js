const request = require('supertest');
const app = require('../src/app');
const db = require('../src/db');

// Uma segunda-feira daqui a pelo menos 2 semanas (sempre no futuro)
function segundaFutura() {
  const d = new Date();
  d.setDate(d.getDate() + 14);
  while (d.getDay() !== 1) d.setDate(d.getDate() + 1);
  return d.toISOString().slice(0, 10);
}
const SEG = segundaFutura();
const somaDias = (data, n) => {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const as = (data, hora) => `${data}T${hora}:00-03:00`;

const pedido = (extra = {}) => ({
  servico_id: 1,
  inicio: as(SEG, '08:00'),
  descricao: 'Pintar sala e quarto',
  cliente: { nome: 'Maria Souza', telefone: '(11) 98888-7777' },
  endereco: { logradouro: 'Rua Voluntários da Pátria', numero: '1500', bairro: 'Santana', cep: '02011-000' },
  ...extra,
});

let token;
const auth = () => ({ Authorization: `Bearer ${token}` });

afterAll(() => db.pool.end());

describe('Rotas públicas', () => {
  test('saúde da API', async () => {
    const r = await request(app).get('/api/saude');
    expect(r.status).toBe(200);
  });

  test('lista serviços e dados da empresa', async () => {
    const s = await request(app).get('/api/servicos');
    expect(s.body.length).toBe(7);
    const e = await request(app).get('/api/empresa');
    expect(e.body.nome).toBe('EJ Serviços Gerais');
    expect(e.body.horarios).toHaveLength(6); // segunda a sábado
  });

  test('horários livres de uma segunda: 06h às 16h (11 opções)', async () => {
    const r = await request(app).get(`/api/horarios-disponiveis?data=${SEG}`);
    expect(r.status).toBe(200);
    expect(r.body.horarios.map((h) => h.hora)).toEqual(
      ['06:00', '07:00', '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00', '15:00', '16:00']);
  });

  test('domingo não tem horários', async () => {
    const r = await request(app).get(`/api/horarios-disponiveis?data=${somaDias(SEG, 6)}`);
    expect(r.body.horarios).toHaveLength(0);
  });

  test('data em formato errado → 400', async () => {
    const r = await request(app).get('/api/horarios-disponiveis?data=01/12/2026');
    expect(r.status).toBe(400);
  });

  test('cliente agenda uma visita', async () => {
    const r = await request(app).post('/api/agendamentos').send(pedido());
    expect(r.status).toBe(201);
    expect(r.body.visita.status).toBe('solicitada');
    expect(r.body.visita.servico).toBe('Pintura');
  });

  test('horário ocupado → 409', async () => {
    const r = await request(app).post('/api/agendamentos')
      .send(pedido({ cliente: { nome: 'João', telefone: '11977776666' } }));
    expect(r.status).toBe(409);
  });

  test('horário fora da grade (07:30) → 409', async () => {
    const r = await request(app).post('/api/agendamentos').send(pedido({ inicio: as(SEG, '07:30') }));
    expect(r.status).toBe(409);
  });

  test('telefone inválido → 400 com o campo indicado', async () => {
    const r = await request(app).post('/api/agendamentos')
      .send(pedido({ inicio: as(SEG, '14:00'), cliente: { nome: 'Ana', telefone: '1234' } }));
    expect(r.status).toBe(400);
    expect(r.body.detalhes[0].campo).toBe('cliente.telefone');
  });

  test('campo anti-robô preenchido → 400', async () => {
    const r = await request(app).post('/api/agendamentos').send(pedido({ inicio: as(SEG, '14:00'), site: 'spam' }));
    expect(r.status).toBe(400);
  });

  test('horários livres descontam a visita marcada (07h, 08h e 09h saem)', async () => {
    const r = await request(app).get(`/api/horarios-disponiveis?data=${SEG}`);
    expect(r.body.horarios).toHaveLength(8);
  });

  test('dias disponíveis na semana (sem domingo)', async () => {
    const r = await request(app).get(`/api/dias-disponiveis?inicio=${SEG}&fim=${somaDias(SEG, 6)}`);
    expect(r.body.map((d) => d.data)).toHaveLength(6);
  });
});

describe('Autenticação', () => {
  test('painel sem login → 401', async () => {
    const r = await request(app).get('/api/admin/resumo');
    expect(r.status).toBe(401);
  });

  test('senha errada → 401', async () => {
    const r = await request(app).post('/api/auth/login').send({ email: 'admin@ej.com', senha: 'errada' });
    expect(r.status).toBe(401);
  });

  test('login correto devolve token', async () => {
    const r = await request(app).post('/api/auth/login').send({ email: 'ADMIN@ej.com', senha: 'senha-forte-123' });
    expect(r.status).toBe(200);
    token = r.body.token;
    const me = await request(app).get('/api/auth/me').set(auth());
    expect(me.body.email).toBe('admin@ej.com');
  });

  test('token inválido → 401', async () => {
    const r = await request(app).get('/api/admin/resumo').set({ Authorization: 'Bearer abc' });
    expect(r.status).toBe(401);
  });
});

describe('Painel – visitas', () => {
  let idVisita;

  test('lista visitas pendentes', async () => {
    const r = await request(app).get('/api/admin/visitas?status=solicitada').set(auth());
    expect(r.body.total).toBe(1);
    idVisita = r.body.itens[0].id;
    expect(r.body.itens[0].cliente.telefone).toBe('11988887777');
  });

  test('confirma a visita', async () => {
    const r = await request(app).patch(`/api/admin/visitas/${idVisita}/status`).set(auth()).send({ status: 'confirmada' });
    expect(r.status).toBe(200);
    expect(r.body.status).toBe('confirmada');
  });

  test('transição inválida (confirmada → recusada) → 422', async () => {
    const r = await request(app).patch(`/api/admin/visitas/${idVisita}/status`).set(auth()).send({ status: 'recusada' });
    expect(r.status).toBe(422);
  });

  test('remarcar para horário de outra visita → 409', async () => {
    await request(app).post('/api/agendamentos')
      .send(pedido({ inicio: as(SEG, '14:00'), cliente: { nome: 'Carlos Lima', telefone: '11955554444' } }));
    const r = await request(app).patch(`/api/admin/visitas/${idVisita}/remarcar`).set(auth()).send({ inicio: as(SEG, '13:00') });
    expect(r.status).toBe(409);
  });

  test('remarcar para horário livre', async () => {
    const r = await request(app).patch(`/api/admin/visitas/${idVisita}/remarcar`).set(auth()).send({ inicio: as(SEG, '10:00') });
    expect(r.status).toBe(200);
    expect(new Date(r.body.fim) - new Date(r.body.inicio)).toBe(2 * 3600 * 1000);
  });

  test('detalhe traz histórico de status', async () => {
    const r = await request(app).get(`/api/admin/visitas/${idVisita}`).set(auth());
    expect(r.body.historico.map((h) => h.status_para)).toEqual(['solicitada', 'confirmada']);
  });

  test('anotação interna', async () => {
    const r = await request(app).patch(`/api/admin/visitas/${idVisita}`).set(auth()).send({ observacao_interna: 'Levar escada' });
    expect(r.body.observacao_interna).toBe('Levar escada');
  });

  test('visita inexistente → 404', async () => {
    const r = await request(app).get('/api/admin/visitas/9999').set(auth());
    expect(r.status).toBe(404);
  });
});

describe('Painel – obras, bloqueios e agenda', () => {
  let idObra;

  test('cria obra a partir da visita e avisa sobre visitas no período', async () => {
    const { rows: [v] } = await db.query("SELECT id FROM visitas WHERE status = 'confirmada' LIMIT 1");
    await request(app).patch(`/api/admin/visitas/${v.id}/status`).set(auth()).send({ status: 'realizada' });

    const r = await request(app).post('/api/admin/obras').set(auth()).send({
      visita_id: v.id, titulo: 'Pintura de sala e quarto', data_inicio: SEG, data_fim: somaDias(SEG, 2),
      valor_orcado: 2800, status: 'aprovada',
    });
    expect(r.status).toBe(201);
    idObra = r.body.id;
    expect(r.body.cliente.nome).toBe('Maria Souza');
    expect(r.body.visitas_em_conflito).toHaveLength(1); // a visita do Carlos às 14h
  });

  test('dias de obra não aparecem mais para agendamento', async () => {
    const r = await request(app).get(`/api/horarios-disponiveis?data=${somaDias(SEG, 1)}`);
    expect(r.body.horarios).toHaveLength(0);
  });

  test('data de fim antes do início → 400', async () => {
    const r = await request(app).patch(`/api/admin/obras/${idObra}`).set(auth()).send({ data_fim: somaDias(SEG, -1) });
    expect(r.status).toBe(400);
  });

  test('registra pagamento e calcula valor a receber', async () => {
    const r = await request(app).post(`/api/admin/obras/${idObra}/pagamentos`).set(auth()).send({ valor: 1000 });
    expect(r.body.valor_recebido).toBe(1000);
    expect(r.body.valor_a_receber).toBe(1800);
  });

  test('bloqueio de agenda e exclusão', async () => {
    const quinta = somaDias(SEG, 3);
    const r = await request(app).post('/api/admin/bloqueios').set(auth())
      .send({ inicio: as(quinta, '06:00'), fim: as(quinta, '12:00'), motivo: 'Consulta médica' });
    expect(r.status).toBe(201);
    const livres = await request(app).get(`/api/horarios-disponiveis?data=${quinta}`);
    expect(livres.body.horarios).toHaveLength(5);
    const del = await request(app).delete(`/api/admin/bloqueios/${r.body.id}`).set(auth());
    expect(del.status).toBe(204);
  });

  test('agenda da semana junta visitas e obras', async () => {
    const r = await request(app).get(`/api/admin/agenda?de=${SEG}&ate=${somaDias(SEG, 6)}`).set(auth());
    const tipos = r.body.map((i) => i.tipo);
    expect(tipos).toContain('visita');
    expect(tipos).toContain('obra');
  });

  test('resumo do painel', async () => {
    const r = await request(app).get('/api/admin/resumo').set(auth());
    expect(r.body.visitas_pendentes).toBe(1);
    expect(r.body.valor_a_receber).toBe(1800);
  });
});

describe('Painel – cadastros e configurações', () => {
  test('busca cliente pelo telefone e mostra histórico', async () => {
    const lista = await request(app).get('/api/admin/clientes?busca=98888').set(auth());
    expect(lista.body).toHaveLength(1);
    const det = await request(app).get(`/api/admin/clientes/${lista.body[0].id}`).set(auth());
    expect(det.body.visitas).toHaveLength(1);
    expect(det.body.obras).toHaveLength(1);
  });

  test('cria e desativa um serviço', async () => {
    const c = await request(app).post('/api/admin/servicos').set(auth()).send({ nome: 'Gesso e drywall' });
    expect(c.status).toBe(201);
    const d = await request(app).patch(`/api/admin/servicos/${c.body.id}`).set(auth()).send({ ativo: false });
    expect(d.body.ativo).toBe(false);
    const pub = await request(app).get('/api/servicos');
    expect(pub.body.find((s) => s.nome === 'Gesso e drywall')).toBeUndefined();
  });

  test('serviço duplicado → 409', async () => {
    const r = await request(app).post('/api/admin/servicos').set(auth()).send({ nome: 'Pintura' });
    expect(r.status).toBe(409);
  });

  test('muda o horário de sábado para 06h–12h', async () => {
    const r = await request(app).put('/api/admin/config/horarios').set(auth())
      .send([{ dia_semana: 6, hora_inicio: '06:00', hora_fim: '12:00', ativo: true }]);
    expect(r.status).toBe(200);
    const livres = await request(app).get(`/api/horarios-disponiveis?data=${somaDias(SEG, 5)}`);
    expect(livres.body.horarios).toHaveLength(5); // 06,07,08,09,10
  });

  test('atualiza WhatsApp da empresa', async () => {
    const r = await request(app).patch('/api/admin/config/empresa').set(auth()).send({ whatsapp: '(11) 91234-5678' });
    expect(r.body.whatsapp).toBe('11912345678');
  });

  test('troca de senha', async () => {
    const r = await request(app).patch('/api/auth/senha').set(auth())
      .send({ senha_atual: 'senha-forte-123', nova_senha: 'nova-senha-456' });
    expect(r.status).toBe(200);
    const login = await request(app).post('/api/auth/login').send({ email: 'admin@ej.com', senha: 'nova-senha-456' });
    expect(login.status).toBe(200);
  });

  test('rota inexistente → 404', async () => {
    const r = await request(app).get('/api/nao-existe');
    expect(r.status).toBe(404);
  });
});
