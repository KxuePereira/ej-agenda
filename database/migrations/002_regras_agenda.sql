-- =====================================================================
-- EJ Serviços Gerais – Sistema de Agendamento
-- Migração 002: regras de negócio da agenda
--   * valida se a visita está dentro do horário de atendimento
--   * impede visita em horário bloqueado ou em dia de obra
--   * calcula os horários disponíveis de um dia
--   * visão unificada da agenda (visitas + obras + bloqueios)
-- =====================================================================

BEGIN;

SET TIME ZONE 'America/Sao_Paulo';

-- ---------------------------------------------------------------------
-- Verifica se um intervalo está livre para uma visita.
-- Retorna NULL se estiver livre, ou o motivo do impedimento.
-- p_ignorar_visita: id da própria visita (usado ao remarcar)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_motivo_indisponivel(
  p_inicio TIMESTAMPTZ,
  p_fim    TIMESTAMPTZ,
  p_ignorar_visita INTEGER DEFAULT NULL
) RETURNS TEXT AS $$
DECLARE
  v_local_inicio TIMESTAMP := p_inicio AT TIME ZONE 'America/Sao_Paulo';
  v_local_fim    TIMESTAMP := p_fim    AT TIME ZONE 'America/Sao_Paulo';
  v_horario      horarios_atendimento%ROWTYPE;
BEGIN
  IF v_local_inicio::date <> (v_local_fim - interval '1 second')::date THEN
    RETURN 'A visita precisa começar e terminar no mesmo dia';
  END IF;

  SELECT * INTO v_horario FROM horarios_atendimento
   WHERE dia_semana = EXTRACT(DOW FROM v_local_inicio)::smallint AND ativo;
  IF NOT FOUND THEN
    RETURN 'Não há atendimento neste dia da semana';
  END IF;

  IF v_local_inicio::time < v_horario.hora_inicio OR v_local_fim::time > v_horario.hora_fim
     OR v_local_fim::time = '00:00' THEN
    RETURN format('Fora do horário de atendimento (%s às %s)',
                  to_char(v_horario.hora_inicio, 'HH24:MI'), to_char(v_horario.hora_fim, 'HH24:MI'));
  END IF;

  IF EXISTS (SELECT 1 FROM bloqueios b
              WHERE tstzrange(b.inicio, b.fim, '[)') && tstzrange(p_inicio, p_fim, '[)')) THEN
    RETURN 'Horário bloqueado na agenda';
  END IF;

  IF EXISTS (SELECT 1 FROM obras o
              WHERE o.bloqueia_agenda
                AND o.status IN ('aprovada', 'em_andamento')
                AND v_local_inicio::date BETWEEN o.data_inicio AND o.data_fim) THEN
    RETURN 'Dia reservado para obra em andamento';
  END IF;

  IF EXISTS (SELECT 1 FROM visitas v
              WHERE v.status IN ('solicitada', 'confirmada')
                AND v.id IS DISTINCT FROM p_ignorar_visita
                AND tstzrange(v.inicio, v.fim, '[)') && tstzrange(p_inicio, p_fim, '[)')) THEN
    RETURN 'Já existe uma visita neste horário';
  END IF;

  RETURN NULL;
END;
$$ LANGUAGE plpgsql STABLE;

-- ---------------------------------------------------------------------
-- Trigger: valida a visita antes de gravar (novas ou remarcadas)
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_validar_visita() RETURNS trigger AS $$
DECLARE
  v_motivo TEXT;
BEGIN
  IF NEW.status NOT IN ('solicitada', 'confirmada') THEN
    RETURN NEW;   -- canceladas/recusadas/realizadas não ocupam a agenda
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.inicio = OLD.inicio AND NEW.fim = OLD.fim
     AND OLD.status IN ('solicitada', 'confirmada') THEN
    RETURN NEW;   -- só mudou status/observação: não revalida o horário
  END IF;

  v_motivo := fn_motivo_indisponivel(NEW.inicio, NEW.fim, NEW.id);
  IF v_motivo IS NOT NULL THEN
    RAISE EXCEPTION 'Horário indisponível: %', v_motivo USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_visitas_validar BEFORE INSERT OR UPDATE ON visitas
  FOR EACH ROW EXECUTE FUNCTION fn_validar_visita();

-- ---------------------------------------------------------------------
-- Horários disponíveis para visita em uma data
-- Usada pelo site para mostrar ao cliente apenas horários livres.
-- ---------------------------------------------------------------------
CREATE OR REPLACE FUNCTION fn_horarios_disponiveis(p_data DATE)
RETURNS TABLE (inicio TIMESTAMPTZ, fim TIMESTAMPTZ) AS $$
DECLARE
  v_emp     empresa%ROWTYPE;
  v_horario horarios_atendimento%ROWTYPE;
  v_slot    TIMESTAMP;
  v_ini     TIMESTAMPTZ;
  v_fim     TIMESTAMPTZ;
BEGIN
  SELECT * INTO v_emp FROM empresa WHERE id = 1;
  SELECT * INTO v_horario FROM horarios_atendimento
   WHERE dia_semana = EXTRACT(DOW FROM p_data)::smallint AND ativo;
  IF NOT FOUND THEN
    RETURN;
  END IF;

  v_slot := p_data + v_horario.hora_inicio;
  WHILE v_slot + make_interval(mins => v_emp.duracao_visita_min) <= p_data + v_horario.hora_fim LOOP
    v_ini := v_slot AT TIME ZONE 'America/Sao_Paulo';
    v_fim := v_ini + make_interval(mins => v_emp.duracao_visita_min);
    IF v_ini >= now() + make_interval(hours => v_emp.antecedencia_min_horas)
       AND fn_motivo_indisponivel(v_ini, v_fim) IS NULL THEN
      inicio := v_ini; fim := v_fim;
      RETURN NEXT;
    END IF;
    v_slot := v_slot + make_interval(mins => v_emp.intervalo_slots_min);
  END LOOP;
END;
$$ LANGUAGE plpgsql STABLE;

-- ---------------------------------------------------------------------
-- Visão unificada da agenda para o painel do empreendedor
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_agenda AS
SELECT 'visita'::text           AS tipo,
       v.id                     AS referencia_id,
       v.inicio,
       v.fim,
       v.status::text           AS status,
       s.nome || ' – ' || c.nome AS titulo,
       c.nome                   AS cliente,
       c.telefone,
       e.logradouro || ', ' || e.numero || ' – ' || e.bairro AS endereco
  FROM visitas v
  JOIN clientes c  ON c.id = v.cliente_id
  JOIN servicos s  ON s.id = v.servico_id
  JOIN enderecos e ON e.id = v.endereco_id
 WHERE v.status IN ('solicitada', 'confirmada', 'realizada')
UNION ALL
SELECT 'obra',
       o.id,
       (o.data_inicio::timestamp)            AT TIME ZONE 'America/Sao_Paulo',
       ((o.data_fim + 1)::timestamp)         AT TIME ZONE 'America/Sao_Paulo',
       o.status::text,
       o.titulo,
       c.nome,
       c.telefone,
       e.logradouro || ', ' || e.numero || ' – ' || e.bairro
  FROM obras o
  JOIN clientes c  ON c.id = o.cliente_id
  JOIN enderecos e ON e.id = o.endereco_id
 WHERE o.status IN ('aprovada', 'em_andamento', 'concluida')
UNION ALL
SELECT 'bloqueio', b.id, b.inicio, b.fim, 'bloqueado', COALESCE(b.motivo, 'Indisponível'), NULL, NULL, NULL
  FROM bloqueios b;

-- ---------------------------------------------------------------------
-- Resumo para o painel (cartões de indicadores)
-- ---------------------------------------------------------------------
CREATE OR REPLACE VIEW vw_resumo_painel AS
SELECT
  (SELECT count(*) FROM visitas WHERE status = 'solicitada')                                     AS visitas_pendentes,
  (SELECT count(*) FROM visitas WHERE status = 'confirmada' AND inicio >= now())                 AS visitas_confirmadas_futuras,
  (SELECT count(*) FROM obras   WHERE status = 'em_andamento')                                   AS obras_em_andamento,
  (SELECT COALESCE(sum(valor_orcado - valor_recebido), 0) FROM obras
     WHERE status IN ('aprovada', 'em_andamento', 'concluida'))                                  AS valor_a_receber;

COMMIT;
