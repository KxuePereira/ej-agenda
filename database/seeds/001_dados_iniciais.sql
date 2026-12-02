-- =====================================================================
-- Dados iniciais da EJ Serviços Gerais
-- (serviços são uma sugestão inicial: ajustar com o empreendedor)
-- =====================================================================
BEGIN;

INSERT INTO empresa (id, nome, whatsapp, regiao_atendimento, duracao_visita_min, intervalo_slots_min, antecedencia_min_horas)
VALUES (1, 'EJ Serviços Gerais', NULL,
        'Zona Norte de São Paulo (atende outras regiões mediante consulta)',
        120, 60, 12)
ON CONFLICT (id) DO NOTHING;

-- Segunda (1) a sábado (6), das 06:00 às 18:00. Domingo (0) sem atendimento.
INSERT INTO horarios_atendimento (dia_semana, hora_inicio, hora_fim, ativo) VALUES
  (0, '06:00', '18:00', FALSE),
  (1, '06:00', '18:00', TRUE),
  (2, '06:00', '18:00', TRUE),
  (3, '06:00', '18:00', TRUE),
  (4, '06:00', '18:00', TRUE),
  (5, '06:00', '18:00', TRUE),
  (6, '06:00', '18:00', TRUE)
ON CONFLICT (dia_semana) DO NOTHING;

INSERT INTO servicos (nome, descricao, ordem) VALUES
  ('Pintura',              'Pintura interna e externa, massa corrida e textura', 1),
  ('Alvenaria',            'Construção e reparo de paredes, muros e contrapiso', 2),
  ('Elétrica',             'Instalação e manutenção de tomadas, interruptores e iluminação', 3),
  ('Hidráulica',           'Vazamentos, troca de torneiras, registros e encanamentos', 4),
  ('Revestimentos',        'Assentamento de pisos e azulejos', 5),
  ('Reforma geral',        'Reformas completas de cômodos e pequenas obras', 6),
  ('Manutenção e reparos', 'Pequenos consertos e serviços gerais', 7)
ON CONFLICT (nome) DO NOTHING;

COMMIT;
