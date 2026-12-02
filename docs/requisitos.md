# Levantamento de Requisitos – Sistema de Agendamento EJ Serviços Gerais

**Projeto de Extensão – UNIP, Ciência da Computação**
**Aluno:** Kauê Vitor Pereira Santos – RA N083BC4
**Cliente (comunidade):** EJ Serviços Gerais – microempreendedor individual (MEI), Zona Norte de São Paulo
**Entrega 1 de 3:** Banco de Dados

---

## 1. Contexto

A EJ Serviços Gerais é um MEI que realiza serviços de obra e manutenção residencial. Hoje os pedidos chegam de forma desorganizada (ligações e mensagens), e a agenda é controlada manualmente, o que gera conflitos de horário, esquecimentos e dificuldade de acompanhar as obras em andamento.

**Objetivo:** criar um site onde clientes agendem visitas para orçamento e um painel onde o empreendedor organize sua agenda de visitas e obras.

## 2. Regras do negócio (informadas pelo empreendedor)

| Regra | Valor |
|---|---|
| Dias de atendimento | Segunda a sábado |
| Horário | 06:00 às 18:00 |
| Duração média de uma visita | 2 horas |
| Região principal | Zona Norte de São Paulo |
| Outras regiões | Atende, mediante consulta (deslocamento maior) |

**Decisão de modelagem:** obras duram vários dias, então o cliente **não agenda a obra diretamente**. Ele agenda uma **visita para orçamento** (2 h). Após a visita, o empreendedor cadastra a **obra** com período de execução, e esses dias ficam reservados na agenda.

## 3. Atores

- **Cliente:** pessoa que solicita um serviço pelo site, sem login, identificada pelo WhatsApp.
- **Empreendedor (administrador):** acessa o painel com login e senha.

## 4. Requisitos funcionais

| ID | Requisito | Ator |
|---|---|---|
| RF01 | Visualizar os serviços oferecidos | Cliente |
| RF02 | Consultar horários livres para visita em uma data | Cliente |
| RF03 | Solicitar visita informando serviço, horário, endereço, descrição e contato | Cliente |
| RF04 | Acessar o painel com e-mail e senha | Empreendedor |
| RF05 | Visualizar a agenda (visitas, obras e bloqueios) por dia, semana e mês | Empreendedor |
| RF06 | Confirmar, recusar, remarcar, cancelar ou marcar como realizada uma visita | Empreendedor |
| RF07 | Cadastrar obra com período, valor orçado e status | Empreendedor |
| RF08 | Bloquear períodos da agenda (folgas, feriados, compromissos) | Empreendedor |
| RF09 | Configurar horários de atendimento e duração da visita | Empreendedor |
| RF10 | Consultar histórico de clientes, visitas e obras | Empreendedor |
| RF11 | Ver resumo: visitas pendentes, obras em andamento, valores a receber | Empreendedor |

## 5. Requisitos não funcionais

| ID | Requisito |
|---|---|
| RNF01 | O banco deve impedir duas visitas no mesmo horário, mesmo com acessos simultâneos |
| RNF02 | Visitas só podem ser marcadas dentro do horário de atendimento |
| RNF03 | Datas e horas armazenadas com fuso horário (America/Sao_Paulo) |
| RNF04 | Senhas armazenadas apenas como hash (bcrypt), nunca em texto puro |
| RNF05 | Histórico de alterações de status das visitas (auditoria) |
| RNF06 | Site responsivo, utilizável no celular |
| RNF07 | Hospedagem gratuita (sem custo para o MEI) |

## 6. Como o banco atende aos requisitos

| Requisito | Implementação no PostgreSQL |
|---|---|
| RF02 | Função `fn_horarios_disponiveis(data)` |
| RF05 | Visão `vw_agenda` (une visitas, obras e bloqueios) |
| RF06 / RNF05 | Enum `status_visita` + tabela `visitas_historico` com trigger |
| RF07 | Tabela `obras` com `bloqueia_agenda` |
| RF08 | Tabela `bloqueios` |
| RF09 | Tabelas `empresa` e `horarios_atendimento` |
| RF11 | Visão `vw_resumo_painel` |
| RNF01 | Restrição `EXCLUDE USING gist` sobre `tstzrange(inicio, fim)` + trigger de validação |
| RNF02 | Função `fn_motivo_indisponivel` chamada pelo trigger `trg_visitas_validar` |
| RNF03 | Colunas `TIMESTAMPTZ` e conversões explícitas de fuso |

## 7. Próximas entregas

- **Entrega 2 – Back-end:** API REST em Node.js + Express, autenticação JWT, rotas públicas e do painel.
- **Entrega 3 – Front-end:** site e painel em React, publicação online e treinamento do empreendedor.
