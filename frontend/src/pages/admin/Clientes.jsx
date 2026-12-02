import { useEffect, useState } from 'react'
import { api } from '../../api'
import { Aviso, Badge, Carregando, Modal, Vazio, useDados } from '../../components/ui'
import { fmtDataHora, fmtDia, fmtMoeda, fmtTelefone, linkWhatsApp } from '../../util'

export default function Clientes() {
  const [texto, setTexto] = useState('')
  const [busca, setBusca] = useState('')
  useEffect(() => { const t = setTimeout(() => setBusca(texto.trim()), 300); return () => clearTimeout(t) }, [texto])
  const { dados, carregando, erro } = useDados(() => api('/admin/clientes', { query: { busca } }), [busca])
  const [aberto, setAberto] = useState(null)

  return (
    <>
      <div className="cabecalho"><h1>Clientes</h1></div>
      <div className="campo" style={{ maxWidth: 420 }}>
        <label htmlFor="busca" className="sr-only">Buscar cliente</label>
        <input id="busca" type="search" placeholder="Buscar por nome ou telefone" value={texto} onChange={(e) => setTexto(e.target.value)} />
      </div>
      {erro && <Aviso>{erro}</Aviso>}
      {carregando && !dados ? <Carregando /> : !dados?.length ? <Vazio>Nenhum cliente encontrado.</Vazio> : (
        <table className="tabela">
          <thead><tr><th>Nome</th><th>WhatsApp</th><th>Visitas</th><th>Obras</th></tr></thead>
          <tbody>
            {dados.map((c) => (
              <tr key={c.id} className="clicavel" onClick={() => setAberto(c.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setAberto(c.id)}>
                <td data-rotulo="Nome"><strong>{c.nome}</strong></td>
                <td data-rotulo="WhatsApp">{fmtTelefone(c.telefone)}</td>
                <td data-rotulo="Visitas">{c.total_visitas}</td>
                <td data-rotulo="Obras">{c.total_obras}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {aberto && <ClienteDetalhe id={aberto} onFechar={() => setAberto(null)} />}
    </>
  )
}

function ClienteDetalhe({ id, onFechar }) {
  const { dados: c, carregando, erro } = useDados(() => api(`/admin/clientes/${id}`), [id])
  return (
    <Modal titulo={c?.nome || 'Cliente'} aberto onFechar={onFechar} largo>
      {carregando ? <Carregando /> : erro ? <Aviso>{erro}</Aviso> : (
        <>
          <dl className="detalhes">
            <dt>WhatsApp</dt><dd><a href={linkWhatsApp(c.telefone)} target="_blank" rel="noreferrer">{fmtTelefone(c.telefone)}</a></dd>
            {c.email && <><dt>E-mail</dt><dd>{c.email}</dd></>}
            <dt>Endereços</dt><dd>{c.enderecos.map((e) => <div key={e.id}>{e.logradouro}, {e.numero} – {e.bairro}</div>)}</dd>
          </dl>
          <h3 style={{ fontSize: '1rem' }}>Visitas</h3>
          {!c.visitas.length ? <Vazio>Sem visitas.</Vazio> : (
            <ul className="lista">{c.visitas.map((v) => <li key={v.id}><div className="principal"><strong>{v.servico}</strong><small>{fmtDataHora(v.inicio)}</small></div><Badge status={v.status} /></li>)}</ul>
          )}
          <h3 style={{ fontSize: '1rem', marginTop: '1rem' }}>Obras</h3>
          {!c.obras.length ? <Vazio>Sem obras.</Vazio> : (
            <ul className="lista">{c.obras.map((o) => <li key={o.id}><div className="principal"><strong>{o.titulo}</strong><small>{fmtDia(o.data_inicio, { day: '2-digit', month: '2-digit', year: 'numeric' })} · {fmtMoeda(o.valor_orcado)}</small></div><Badge tipo="obra" status={o.status} /></li>)}</ul>
          )}
        </>
      )}
    </Modal>
  )
}
