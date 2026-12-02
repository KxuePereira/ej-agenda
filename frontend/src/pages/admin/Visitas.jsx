import { useState } from 'react'
import { api } from '../../api'
import { Aviso, Badge, Carregando, Vazio, useDados } from '../../components/ui'
import { fmtDataHora, fmtTelefone, STATUS_VISITA } from '../../util'
import VisitaDetalhe from './VisitaDetalhe'

export default function Visitas() {
  const [status, setStatus] = useState('solicitada')
  const [pagina, setPagina] = useState(1)
  const { dados, carregando, erro, recarregar } = useDados(() => api('/admin/visitas', { query: { status, pagina, por_pagina: 20 } }), [status, pagina])
  const [aberta, setAberta] = useState(null)
  const totalPaginas = dados ? Math.max(1, Math.ceil(dados.total / dados.por_pagina)) : 1

  return (
    <>
      <div className="cabecalho"><h1>Visitas</h1></div>
      <div className="filtros" role="tablist">
        {[['', 'Todas'], ...Object.entries(STATUS_VISITA).map(([k, s]) => [k, s.rotulo])].map(([k, rotulo]) => (
          <button key={k} role="tab" aria-selected={status === k} className={`filtro ${status === k ? 'ativo' : ''}`} onClick={() => { setStatus(k); setPagina(1) }}>{rotulo}</button>
        ))}
      </div>
      {erro && <Aviso>{erro}</Aviso>}
      {carregando && !dados ? <Carregando /> : !dados?.itens.length ? <Vazio>Nenhuma visita aqui.</Vazio> : (
        <table className="tabela">
          <thead><tr><th>Quando</th><th>Cliente</th><th>Serviço</th><th>Bairro</th><th>Status</th></tr></thead>
          <tbody>
            {dados.itens.map((v) => (
              <tr key={v.id} className="clicavel" onClick={() => setAberta(v.id)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setAberta(v.id)}>
                <td data-rotulo="Quando"><strong>{fmtDataHora(v.inicio)}</strong></td>
                <td data-rotulo="Cliente">{v.cliente.nome}<br /><small>{fmtTelefone(v.cliente.telefone)}</small></td>
                <td data-rotulo="Serviço">{v.servico.nome}</td>
                <td data-rotulo="Bairro">{v.endereco.bairro}</td>
                <td><Badge status={v.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {totalPaginas > 1 && (
        <div style={{ display: 'flex', gap: '.5rem', justifyContent: 'center', marginTop: '1rem', alignItems: 'center' }}>
          <button className="btn btn-contorno btn-pequeno" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>Anterior</button>
          <span>{pagina} de {totalPaginas}</span>
          <button className="btn btn-contorno btn-pequeno" disabled={pagina >= totalPaginas} onClick={() => setPagina(pagina + 1)}>Próxima</button>
        </div>
      )}
      {aberta && <VisitaDetalhe id={aberta} onFechar={() => setAberta(null)} onAlterado={recarregar} />}
    </>
  )
}
