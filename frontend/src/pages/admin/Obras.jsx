import { useState } from 'react'
import { api } from '../../api'
import { Aviso, Badge, Carregando, Modal, Vazio, useDados, useToast } from '../../components/ui'
import { fmtDia, fmtMoeda, fmtTelefone, linkWhatsApp, STATUS_OBRA } from '../../util'
import ObraForm from './ObraForm'

export default function Obras() {
  const [status, setStatus] = useState('')
  const { dados, carregando, erro, recarregar } = useDados(() => api('/admin/obras', { query: { status } }), [status])
  const [aberta, setAberta] = useState(null)

  return (
    <>
      <div className="cabecalho">
        <div><h1>Obras</h1><p>Para criar uma obra, abra uma visita confirmada ou realizada e use "Criar obra".</p></div>
      </div>
      <div className="filtros" role="tablist">
        {[['', 'Todas'], ...Object.entries(STATUS_OBRA).map(([k, s]) => [k, s.rotulo])].map(([k, r]) => (
          <button key={k} role="tab" aria-selected={status === k} className={`filtro ${status === k ? 'ativo' : ''}`} onClick={() => setStatus(k)}>{r}</button>
        ))}
      </div>
      {erro && <Aviso>{erro}</Aviso>}
      {carregando && !dados ? <Carregando /> : !dados?.length ? <Vazio>Nenhuma obra cadastrada.</Vazio> : (
        <table className="tabela">
          <thead><tr><th>Obra</th><th>Cliente</th><th>Período</th><th>Valor</th><th>A receber</th><th>Status</th></tr></thead>
          <tbody>
            {dados.map((o) => (
              <tr key={o.id} className="clicavel" onClick={() => setAberta(o)} tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setAberta(o)}>
                <td data-rotulo="Obra"><strong>{o.titulo}</strong><br /><small>{o.servico.nome}</small></td>
                <td data-rotulo="Cliente">{o.cliente.nome}</td>
                <td data-rotulo="Período">{fmtDia(o.data_inicio, { day: '2-digit', month: '2-digit' })} a {fmtDia(o.data_fim, { day: '2-digit', month: '2-digit' })}</td>
                <td data-rotulo="Valor">{fmtMoeda(o.valor_orcado)}</td>
                <td data-rotulo="A receber">{fmtMoeda(o.valor_a_receber)}</td>
                <td><Badge tipo="obra" status={o.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      {aberta && <ObraDetalhe obraInicial={aberta} onFechar={() => setAberta(null)} onAlterado={recarregar} />}
    </>
  )
}

function ObraDetalhe({ obraInicial, onFechar, onAlterado }) {
  const { dados: o, recarregar } = useDados(() => api(`/admin/obras/${obraInicial.id}`), [obraInicial.id])
  const [editando, setEditando] = useState(false)
  const [valor, setValor] = useState('')
  const [erro, setErro] = useState('')
  const { toast, Toast } = useToast()
  const obra = o || obraInicial

  const pagar = async (e) => {
    e.preventDefault()
    setErro('')
    try { await api(`/admin/obras/${obra.id}/pagamentos`, { method: 'POST', body: { valor: Number(valor) } }); setValor(''); toast('Pagamento registrado'); recarregar(); onAlterado() }
    catch (err) { setErro(err.message) }
  }
  const mudar = async (status) => {
    try { await api(`/admin/obras/${obra.id}`, { method: 'PATCH', body: { status } }); toast('Situação atualizada'); recarregar(); onAlterado() }
    catch (err) { setErro(err.message) }
  }
  const pct = obra.valor_orcado ? Math.min(100, Math.round((obra.valor_recebido / obra.valor_orcado) * 100)) : 0

  return (
    <Modal titulo={obra.titulo} aberto onFechar={onFechar} largo>
      {editando ? <ObraForm obra={obra} onFechar={() => setEditando(false)} onSalvo={() => { setEditando(false); recarregar(); onAlterado() }} /> : (
        <>
          <Aviso>{erro}</Aviso>
          <dl className="detalhes">
            <dt>Situação</dt><dd><Badge tipo="obra" status={obra.status} /></dd>
            <dt>Cliente</dt><dd>{obra.cliente.nome} · <a href={linkWhatsApp(obra.cliente.telefone)} target="_blank" rel="noreferrer">{fmtTelefone(obra.cliente.telefone)}</a></dd>
            <dt>Endereço</dt><dd>{obra.endereco.logradouro}, {obra.endereco.numero} – {obra.endereco.bairro}</dd>
            <dt>Período</dt><dd>{fmtDia(obra.data_inicio, { day: '2-digit', month: '2-digit', year: 'numeric' })} a {fmtDia(obra.data_fim, { day: '2-digit', month: '2-digit', year: 'numeric' })}{obra.bloqueia_agenda && ' · dias reservados na agenda'}</dd>
            <dt>Financeiro</dt>
            <dd>
              Orçado {fmtMoeda(obra.valor_orcado)} · Recebido {fmtMoeda(obra.valor_recebido)} · <strong>Falta {fmtMoeda(obra.valor_a_receber)}</strong>
              {obra.valor_orcado > 0 && <div className="progresso" aria-label={`${pct}% recebido`}><span style={{ width: `${pct}%` }} /></div>}
            </dd>
            {obra.descricao && <><dt>Descrição</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{obra.descricao}</dd></>}
            {obra.observacoes && <><dt>Observações</dt><dd style={{ whiteSpace: 'pre-wrap' }}>{obra.observacoes}</dd></>}
          </dl>

          <form onSubmit={pagar} style={{ display: 'flex', gap: '.5rem', alignItems: 'flex-end', marginBottom: '1rem' }}>
            <div className="campo" style={{ margin: 0, flex: 1 }}>
              <label htmlFor="pag">Registrar pagamento recebido (R$)</label>
              <input id="pag" type="number" min="0.01" step="0.01" inputMode="decimal" value={valor} onChange={(e) => setValor(e.target.value)} required />
            </div>
            <button className="btn btn-verde">Registrar</button>
          </form>

          <div className="barra-acoes">
            {obra.status === 'orcamento' && <button className="btn btn-escuro" onClick={() => mudar('aprovada')}>Cliente aprovou</button>}
            {['orcamento', 'aprovada'].includes(obra.status) && <button className="btn btn-primario" onClick={() => mudar('em_andamento')}>Iniciar obra</button>}
            {obra.status === 'em_andamento' && <button className="btn btn-verde" onClick={() => mudar('concluida')}>Concluir obra</button>}
            <button className="btn btn-contorno" onClick={() => setEditando(true)}>Editar</button>
            {!['concluida', 'cancelada'].includes(obra.status) && <button className="btn btn-perigo" onClick={() => mudar('cancelada')}>Cancelar obra</button>}
          </div>
          <Toast />
        </>
      )}
    </Modal>
  )
}
