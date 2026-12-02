import { useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { useAuth } from '../../auth'
import { Aviso, Badge, Carregando, Vazio, useDados, useToast } from '../../components/ui'
import { fmtDataHora, fmtHora, fmtMoeda, fmtDia, hojeISO } from '../../util'
import VisitaDetalhe from './VisitaDetalhe'

export default function Inicio() {
  const { usuario } = useAuth()
  const resumo = useDados(() => api('/admin/resumo'))
  const pendentes = useDados(() => api('/admin/visitas', { query: { status: 'solicitada', por_pagina: 50 } }))
  const [aberta, setAberta] = useState(null)
  const { toast, Toast } = useToast()

  const atualizar = () => { resumo.recarregar(); pendentes.recarregar() }
  const confirmar = async (id) => {
    try { await api(`/admin/visitas/${id}/status`, { method: 'PATCH', body: { status: 'confirmada' } }); toast('Visita confirmada'); atualizar() }
    catch (e) { toast(e.message, 'erro') }
  }

  const r = resumo.dados
  return (
    <>
      <div className="cabecalho">
        <div>
          <h1>Olá, {usuario.nome.split(' ')[0]}!</h1>
          <p>{fmtDia(hojeISO(), { weekday: 'long', day: '2-digit', month: 'long' })}</p>
        </div>
        <Link to="/painel/agenda" className="btn btn-escuro">Ver agenda da semana</Link>
      </div>

      {resumo.erro && <Aviso>{resumo.erro}</Aviso>}
      {!r ? <Carregando /> : (
        <div className="indicadores">
          <Link to="/painel/visitas" className={`indicador ${r.visitas_pendentes ? 'destaque' : ''}`}><div className="rotulo">Pedidos para responder</div><div className="valor">{r.visitas_pendentes}</div></Link>
          <Link to="/painel/visitas" className="indicador"><div className="rotulo">Visitas confirmadas</div><div className="valor">{r.visitas_confirmadas_futuras}</div></Link>
          <Link to="/painel/obras" className="indicador"><div className="rotulo">Obras em andamento</div><div className="valor">{r.obras_em_andamento}</div></Link>
          <Link to="/painel/obras" className="indicador"><div className="rotulo">A receber</div><div className="valor" style={{ fontSize: '1.5rem' }}>{fmtMoeda(r.valor_a_receber)}</div></Link>
        </div>
      )}

      <div className="duas-colunas">
        <section className="cartao">
          <h2 style={{ fontSize: '1.1rem' }}>Pedidos novos</h2>
          {pendentes.carregando && !pendentes.dados ? <Carregando /> : !pendentes.dados?.itens.length ? <Vazio>Nenhum pedido esperando resposta. 👍</Vazio> : (
            <ul className="lista">
              {pendentes.dados.itens.map((v) => (
                <li key={v.id}>
                  <button className="principal" style={{ background: 'none', border: 0, padding: 0, textAlign: 'left', cursor: 'pointer' }} onClick={() => setAberta(v.id)}>
                    <strong>{v.cliente.nome} – {v.servico.nome}</strong>
                    <small>{fmtDataHora(v.inicio)} · {v.endereco.bairro}</small>
                  </button>
                  <div className="acoes">
                    <button className="btn btn-verde btn-pequeno" onClick={() => confirmar(v.id)}>Confirmar</button>
                    <button className="btn btn-contorno btn-pequeno" onClick={() => setAberta(v.id)}>Ver</button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="cartao">
          <h2 style={{ fontSize: '1.1rem' }}>Hoje</h2>
          {!r ? <Carregando /> : !r.agenda_de_hoje.length ? <Vazio>Nada marcado para hoje.</Vazio> : (
            <ul className="lista">
              {r.agenda_de_hoje.map((i) => (
                <li key={`${i.tipo}-${i.referencia_id}`}>
                  <div className="principal">
                    <strong>{i.tipo === 'visita' ? `${fmtHora(i.inicio)} – ${i.titulo}` : i.titulo}</strong>
                    <small>{i.tipo === 'obra' ? 'Obra' : i.tipo === 'bloqueio' ? 'Bloqueado' : i.endereco}</small>
                  </div>
                  {i.tipo === 'visita' ? <button className="btn btn-contorno btn-pequeno" onClick={() => setAberta(i.referencia_id)}>Abrir</button> : i.tipo === 'obra' && <Badge tipo="obra" status={i.status} />}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {aberta && <VisitaDetalhe id={aberta} onFechar={() => setAberta(null)} onAlterado={atualizar} />}
      <Toast />
    </>
  )
}
