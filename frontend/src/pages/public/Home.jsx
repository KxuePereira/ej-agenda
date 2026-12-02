import { Link } from 'react-router-dom'
import { api } from '../../api'
import { useDados } from '../../components/ui'
import Marca, { IconeWhats } from '../../components/Marca'
import { linkWhatsApp, fmtTelefone } from '../../util'

const ICONES = { Pintura: '🖌️', Alvenaria: '🧱', 'Elétrica': '💡', 'Hidráulica': '🚰', Revestimentos: '🔲', 'Reforma geral': '🏠', 'Manutenção e reparos': '🔧' }

function resumoHorario(horarios = []) {
  if (!horarios.length) return '—'
  const h = horarios[0]
  const iguais = horarios.every((x) => x.hora_inicio === h.hora_inicio && x.hora_fim === h.hora_fim)
  const seqSegSab = horarios.length === 6 && horarios.every((x, i) => x.dia_semana === i + 1)
  if (iguais && seqSegSab) return `Segunda a sábado, ${h.hora_inicio.replace(':00', 'h')} às ${h.hora_fim.replace(':00', 'h')}`
  const nomes = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb']
  return horarios.map((x) => `${nomes[x.dia_semana]} ${x.hora_inicio}–${x.hora_fim}`).join(' · ')
}

export default function Home() {
  const { dados: empresa } = useDados(() => api('/empresa'))
  const { dados: servicos } = useDados(() => api('/servicos'))
  const whats = empresa?.whatsapp

  return (
    <>
      <header className="topo-site">
        <div className="conteudo">
          <Marca />
          <Link to="/agendar" className="btn btn-primario btn-pequeno">Agendar visita</Link>
        </div>
      </header>

      <section className="hero">
        <div className="conteudo">
          <div>
            <h1>Sua obra em <em>boas mãos</em>, sem dor de cabeça.</h1>
            <p className="sub">Pintura, alvenaria, elétrica, hidráulica e reformas na Zona Norte de São Paulo. Escolha o melhor horário e receba a visita para orçamento.</p>
            <div className="acoes">
              <Link to="/agendar" className="btn btn-primario btn-grande">Agendar visita grátis</Link>
              {whats && <a className="btn btn-whats btn-grande" href={linkWhatsApp(whats, 'Olá! Vim pelo site e gostaria de um orçamento.')} target="_blank" rel="noreferrer"><span style={{ width: 20, display: 'inline-flex' }}><IconeWhats /></span>WhatsApp</a>}
            </div>
            <div className="selos"><span>Orçamento sem compromisso</span><span>Agendamento online</span><span>Atendimento na Zona Norte</span></div>
          </div>
          <aside className="hero-card" aria-label="Informações de atendimento">
            <h3>Atendimento</h3>
            <dl>
              <div><dt>Horário</dt><dd>{resumoHorario(empresa?.horarios)}</dd></div>
              <div><dt>Região</dt><dd>{empresa?.regiao_atendimento || 'Zona Norte de São Paulo'}</dd></div>
              <div><dt>Visita para orçamento</dt><dd>Cerca de {Math.round((empresa?.duracao_visita_min || 120) / 60)} horas</dd></div>
              {whats && <div><dt>WhatsApp</dt><dd>{fmtTelefone(whats)}</dd></div>}
            </dl>
          </aside>
        </div>
      </section>

      <section className="secao" id="servicos">
        <h2>Serviços</h2>
        <p className="intro">Do pequeno reparo à reforma completa.</p>
        <div className="grade-servicos">
          {(servicos || []).map((s) => (
            <article className="servico" key={s.id}>
              <div className="ico" aria-hidden="true">{ICONES[s.nome] || '🛠️'}</div>
              <div><h3>{s.nome}</h3><p>{s.descricao}</p></div>
            </article>
          ))}
        </div>
      </section>

      <section className="secao">
        <h2>Como funciona</h2>
        <p className="intro">Três passos simples, direto pelo celular.</p>
        <div className="passos">
          <div className="passo"><h3>Escolha o serviço e o horário</h3><p>Veja na hora os dias e horários livres na agenda.</p></div>
          <div className="passo"><h3>Receba a confirmação</h3><p>Confirmamos a visita pelo WhatsApp.</p></div>
          <div className="passo"><h3>Visita e orçamento</h3><p>Avaliamos o local e passamos o orçamento sem compromisso.</p></div>
        </div>
      </section>

      <section className="faixa-cta">
        <div className="conteudo">
          <h2>Pronto para começar?</h2>
          <Link to="/agendar" className="btn btn-escuro btn-grande">Agendar minha visita</Link>
        </div>
      </section>

      <footer className="rodape">
        <div className="conteudo">
          <span>© {new Date().getFullYear()} {empresa?.nome || 'EJ Serviços Gerais'}</span>
          <Link to="/painel">Área do prestador</Link>
        </div>
      </footer>

      {whats && (
        <a className="whats-flutuante" href={linkWhatsApp(whats)} target="_blank" rel="noreferrer" aria-label="Conversar no WhatsApp"><IconeWhats /></a>
      )}
    </>
  )
}
