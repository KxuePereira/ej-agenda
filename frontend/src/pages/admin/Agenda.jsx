import { useState } from 'react'
import { api } from '../../api'
import { Aviso, Carregando, useDados } from '../../components/ui'
import { fmtDia, fmtHora, hojeISO, inicioSemana, somaDias, diaDe } from '../../util'
import VisitaDetalhe from './VisitaDetalhe'

export default function Agenda() {
  const [segunda, setSegunda] = useState(() => inicioSemana(hojeISO()))
  const domingo = somaDias(segunda, 6)
  const { dados, carregando, erro, recarregar } = useDados(() => api('/admin/agenda', { query: { de: segunda, ate: domingo } }), [segunda])
  const [aberta, setAberta] = useState(null)
  const hoje = hojeISO()
  const dias = Array.from({ length: 7 }, (_, i) => somaDias(segunda, i))

  // Distribui os itens pelos dias (obras e bloqueios podem ocupar vários dias)
  const doDia = (d) => (dados || []).filter((i) => {
    const ini = diaDe(i.inicio)
    const fim = diaDe(new Date(new Date(i.fim).getTime() - 1))
    return d >= ini && d <= fim
  })

  return (
    <>
      <div className="cabecalho">
        <div>
          <h1>Agenda</h1>
          <p>{fmtDia(segunda, { day: '2-digit', month: 'short' })} a {fmtDia(domingo, { day: '2-digit', month: 'short', year: 'numeric' })}</p>
        </div>
        <div className="semana-nav">
          <button className="btn btn-contorno btn-pequeno" onClick={() => setSegunda(somaDias(segunda, -7))} aria-label="Semana anterior">←</button>
          <button className="btn btn-contorno btn-pequeno" onClick={() => setSegunda(inicioSemana(hoje))}>Hoje</button>
          <button className="btn btn-contorno btn-pequeno" onClick={() => setSegunda(somaDias(segunda, 7))} aria-label="Próxima semana">→</button>
        </div>
      </div>
      {erro && <Aviso>{erro}</Aviso>}
      {carregando && !dados ? <Carregando /> : (
        <div className="semana">
          {dias.map((d) => (
            <section key={d} className={`coluna-dia ${d === hoje ? 'hoje' : ''}`} aria-label={fmtDia(d, { weekday: 'long', day: '2-digit' })}>
              <header>{fmtDia(d, { weekday: 'short' }).replace('.', '')} <small>{fmtDia(d, { day: '2-digit', month: '2-digit' })}</small></header>
              <div className="itens">
                {doDia(d).map((i) => {
                  if (i.tipo === 'visita') return (
                    <button key={`v${i.referencia_id}`} className={`evento visita-${i.status}`} onClick={() => setAberta(i.referencia_id)}>
                      <strong>{fmtHora(i.inicio)}–{fmtHora(i.fim)}</strong><span>{i.titulo}</span>
                    </button>
                  )
                  if (i.tipo === 'obra') return <div key={`o${i.referencia_id}`} className="evento obra"><strong>Obra</strong><span>{i.titulo}</span></div>
                  return <div key={`b${i.referencia_id}`} className="evento bloqueio"><strong>Bloqueado</strong><span>{i.titulo}</span></div>
                })}
              </div>
            </section>
          ))}
        </div>
      )}
      <div className="legenda">
        <span><i style={{ background: '#f59e0b' }} />Pendente</span>
        <span><i style={{ background: '#3b82f6' }} />Confirmada</span>
        <span><i style={{ background: '#22c55e' }} />Realizada</span>
        <span><i style={{ background: '#ea580c' }} />Obra</span>
        <span><i style={{ background: '#9ca3af' }} />Bloqueio</span>
      </div>
      {aberta && <VisitaDetalhe id={aberta} onFechar={() => setAberta(null)} onAlterado={recarregar} />}
    </>
  )
}
