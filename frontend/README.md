# EJ Agenda – Front-end (Entrega 3)

Site do cliente e painel do empreendedor em **React + Vite**.

```bash
npm install
npm run dev        # http://localhost:5173 (a API precisa estar rodando na porta 3333)
npm run build      # gera a pasta dist/ para publicação
```

Em produção, defina `VITE_API_URL` com o endereço da API (veja `.env.example` e `../docs/publicacao.md`).

## Telas

| Rota | Tela |
|---|---|
| `/` | Página da empresa: serviços, como funciona, horário e região |
| `/agendar` | Agendamento em 4 etapas: serviço → dia e horário → endereço (CEP automático) → contato |
| `/painel/login` | Login do empreendedor |
| `/painel` | Início: indicadores, pedidos novos (confirmar com 1 toque) e agenda de hoje |
| `/painel/agenda` | Agenda semanal com visitas, obras e bloqueios |
| `/painel/visitas` | Lista com filtros; detalhe com confirmar, recusar, remarcar, cancelar, WhatsApp e criar obra |
| `/painel/obras` | Obras com período, valores, pagamentos e situação |
| `/painel/clientes` | Busca de clientes e histórico |
| `/painel/config` | Folgas e bloqueios, dados da empresa, horários, serviços e senha |

No celular, o painel ganha uma barra de navegação inferior, e as janelas abrem de baixo para cima.
