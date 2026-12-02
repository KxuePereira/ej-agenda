-- =====================================================================
-- Testes automatizados das regras da agenda
-- Executar em um banco de TESTE já com migrações e seeds aplicadas:
--   psql -d ej_agenda_teste -v ON_ERROR_STOP=1 -f tests/test_regras_agenda.sql
-- Tudo roda dentro de uma transação e é desfeito no final (ROLLBACK).
-- =====================================================================
SET TIME ZONE 'America/Sao_Paulo';
BEGIN;

DO $$
DECLARE
  seg   DATE := (date_trunc('week', now() + interval '14 days'))::date;  -- uma segunda-feira futura
  dom   DATE := seg + 6;
  cli   INTEGER;
  ende  INTEGER;
  srv   INTEGER;
  v1    INTEGER;
  n     INTEGER;
  ok    BOOLEAN;
  tz    CONSTANT TEXT := 'America/Sao_Paulo';
BEGIN
  INSERT INTO clientes (nome, telefone) VALUES ('Cliente Teste', '11999990000') RETURNING id INTO cli;
  INSERT INTO enderecos (cliente_id, logradouro, numero, bairro) VALUES (cli, 'Rua Teste', '10', 'Santana') RETURNING id INTO ende;
  SELECT id INTO srv FROM servicos WHERE nome = 'Pintura';

  -- T1: visita válida em horário comercial
  INSERT INTO visitas (cliente_id, endereco_id, servico_id, inicio, fim)
  VALUES (cli, ende, srv, (seg + time '08:00') AT TIME ZONE tz, (seg + time '10:00') AT TIME ZONE tz)
  RETURNING id INTO v1;
  RAISE NOTICE 'T1 OK – visita válida gravada';

  -- T2: conflito de horário com outra visita
  ok := FALSE;
  BEGIN
    INSERT INTO visitas (cliente_id, endereco_id, servico_id, inicio, fim)
    VALUES (cli, ende, srv, (seg + time '09:00') AT TIME ZONE tz, (seg + time '11:00') AT TIME ZONE tz);
  EXCEPTION WHEN raise_exception OR exclusion_violation THEN ok := TRUE;
  END;
  IF NOT ok THEN RAISE EXCEPTION 'T2 FALHOU – aceitou visita em conflito'; END IF;
  RAISE NOTICE 'T2 OK – conflito de horário bloqueado';

  -- T3: domingo não tem atendimento
  ok := FALSE;
  BEGIN
    INSERT INTO visitas (cliente_id, endereco_id, servico_id, inicio, fim)
    VALUES (cli, ende, srv, (dom + time '08:00') AT TIME ZONE tz, (dom + time '10:00') AT TIME ZONE tz);
  EXCEPTION WHEN raise_exception THEN ok := TRUE;
  END;
  IF NOT ok THEN RAISE EXCEPTION 'T3 FALHOU – aceitou visita no domingo'; END IF;
  RAISE NOTICE 'T3 OK – domingo bloqueado';

  -- T4: fora do horário (17:00 às 19:00)
  ok := FALSE;
  BEGIN
    INSERT INTO visitas (cliente_id, endereco_id, servico_id, inicio, fim)
    VALUES (cli, ende, srv, (seg + time '17:00') AT TIME ZONE tz, (seg + time '19:00') AT TIME ZONE tz);
  EXCEPTION WHEN raise_exception THEN ok := TRUE;
  END;
  IF NOT ok THEN RAISE EXCEPTION 'T4 FALHOU – aceitou visita fora do horário'; END IF;
  RAISE NOTICE 'T4 OK – horário fora do expediente bloqueado';

  -- T5: horários disponíveis na segunda (06–18h, visitas de 2h a cada 1h = 11 opções, menos as que cruzam 08–10h)
  SELECT count(*) INTO n FROM fn_horarios_disponiveis(seg);
  IF n <> 8 THEN RAISE EXCEPTION 'T5 FALHOU – esperado 8 horários livres, obtido %', n; END IF;
  RAISE NOTICE 'T5 OK – % horários livres calculados', n;

  -- T6: cancelar a visita libera o horário
  UPDATE visitas SET status = 'cancelada', motivo_cancelamento = 'teste' WHERE id = v1;
  SELECT count(*) INTO n FROM fn_horarios_disponiveis(seg);
  IF n <> 11 THEN RAISE EXCEPTION 'T6 FALHOU – esperado 11 horários após cancelar, obtido %', n; END IF;
  RAISE NOTICE 'T6 OK – cancelamento liberou a agenda';

  -- T7: histórico de status registrado
  SELECT count(*) INTO n FROM visitas_historico WHERE visita_id = v1;
  IF n <> 2 THEN RAISE EXCEPTION 'T7 FALHOU – histórico com % registros', n; END IF;
  RAISE NOTICE 'T7 OK – histórico de status registrado';

  -- T8: bloqueio de agenda (terça de manhã)
  INSERT INTO bloqueios (inicio, fim, motivo)
  VALUES ((seg + 1 + time '06:00') AT TIME ZONE tz, (seg + 1 + time '12:00') AT TIME ZONE tz, 'Consulta médica');
  SELECT count(*) INTO n FROM fn_horarios_disponiveis(seg + 1);
  IF n <> 5 THEN RAISE EXCEPTION 'T8 FALHOU – esperado 5 horários com bloqueio, obtido %', n; END IF;
  RAISE NOTICE 'T8 OK – bloqueio respeitado';

  -- T9: obra em andamento ocupa os dias (quarta a sexta)
  INSERT INTO obras (cliente_id, endereco_id, servico_id, titulo, data_inicio, data_fim, status, valor_orcado)
  VALUES (cli, ende, srv, 'Pintura apartamento', seg + 2, seg + 4, 'em_andamento', 3500);
  SELECT count(*) INTO n FROM fn_horarios_disponiveis(seg + 3);
  IF n <> 0 THEN RAISE EXCEPTION 'T9 FALHOU – dia de obra ainda tem % horários', n; END IF;
  RAISE NOTICE 'T9 OK – dias de obra bloqueados para visitas';

  -- T10: visão da agenda e resumo do painel
  SELECT count(*) INTO n FROM vw_agenda WHERE tipo IN ('obra', 'bloqueio');
  IF n <> 2 THEN RAISE EXCEPTION 'T10 FALHOU – vw_agenda retornou %', n; END IF;
  SELECT obras_em_andamento INTO n FROM vw_resumo_painel;
  IF n <> 1 THEN RAISE EXCEPTION 'T10 FALHOU – resumo do painel incorreto'; END IF;
  RAISE NOTICE 'T10 OK – visão da agenda e resumo do painel';

  -- T11: telefone inválido é rejeitado
  ok := FALSE;
  BEGIN
    INSERT INTO clientes (nome, telefone) VALUES ('X', '(11) 9999');
  EXCEPTION WHEN check_violation THEN ok := TRUE;
  END;
  IF NOT ok THEN RAISE EXCEPTION 'T11 FALHOU – aceitou telefone inválido'; END IF;
  RAISE NOTICE 'T11 OK – validação de telefone';

  RAISE NOTICE '>>> TODOS OS 11 TESTES PASSARAM <<<';
END $$;

ROLLBACK;
