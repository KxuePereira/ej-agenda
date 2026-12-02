import { useState } from 'react'
import { api } from '../../api'
import { Aviso, Badge, Carregando, Modal, useDados } from '../../components/ui'
import { fmtDataHora, fmtData, fmtHora, fmtTelefone, linkWhatsApp, STATUS_VISITA, hojeISO, somaDias } from '../../util'
import ObraForm from './ObraForm'

export default function VisitaDetalhe({ id, onFechar, onAlterado }) {
  const { dados: v, carregando, erro, recarregar } = useDados(() => api(`/admin/visitas/${id}`), [id])
  const [modo, setModo] = useState(null) // 'remarcar' | 'cancelar' | 'recusar' | 'obra'
  const [msgErro, setMsgErro] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [nota, setNota] = useState(null)

  const executar = async (fn) => {
    setMsgErro(''); setOcupado(true)
    try { await fn(); await recarregar(); onAlterado?.(); setModo(null) } catch (e) { setMsgErro(e.message) } finally { setOcupado(false) }
  }
  const mudarStatus = (status, motivo) => executar(() => api(`/admin/visitas/${id}/status`, { method: 'PATCH', body: { status, motivo } }))

  const textoConfirmacao = v && `Olá, ${v.cliente.nome.split(' ')[0]}! Aqui é da EJ Serviços Gerais. Sua visita para ${v.servico.nome} está CONFIRMADA para ${fmtDataHora(v.inicio)}, no endereço ${v.endereco.logradouro}, ${v.endereco.numero}. Até lá!`

  return (
    <Modal titulo="Visita para orçamento" aberto onFechar={onFechar} largo>
      {carregando && !v ? <Carregando /> : erro ? <Aviso>{erro}</Aviso> : v && (
        <>
          <Aviso>{msgErro}</Aviso>
          <dl className="detalhes">
            <dt>Status</dt><dd><Badge status={v.status} /></dd>
            <dt>Quando</dt><dd><strong>{fmtDataHora(v.inicio)}</strong> até {fmtHora(v.fim)}</dd>
            <dt>Serviço</dt><dd>{v.servico.nome}</dd>
            <dt>Cliente</dt><dd>{v.cliente.nome} · <a href={linkWhatsApp(v.cliente.telefone)} target="_blank" rel="noreferrer">{fmtTelefone(v.cliente.telefone)}</a>{v.cliente.email && <> · {v.cliente.email}</>}</dd>
            <dt>Endereço</dt>
            <dd>
              {v.endereco.logradouro}, {v.endereco.numero}{v.endereco.complemento && ` – ${v.endereco.complemento}`}<br />
              {v.endereco.bairro} – {v.endereco.cidade}/{v.endereco.uf}{v.endereco.cep && ` – CEP ${v.endereco.cep.replace(/(\d{5})(\d{3})/, '$1-$2')}`}
              {!v.endereco.zona_norte && <><br /><span className="badge badge-laranja">Fora da Zona Norte</span></>}
              {v.endereco.referencia && <><br /><small>Ref.: {v.endereco.referencia}</small></>}
              <br /><a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${v.endereco.logradouro}, ${v.endereco.numero}, ${v.endereco.bairro}, ${v.endereco.cidade}`)}`} target="_blank" rel="noreferrer">Abrir no mapa</a>
            </dd>
            <dt>Pedido do cliente</dt><dd>{v.descricao_cliente || <em>Sem descrição</em>}</dd>
            {v.motivo_cancelamento && <><dt>Motivo</dt><dd>{v.motivo_cancelamento}</dd></>}
          </dl>

          <div className="campo">
            <label htmlFor="nota">Anotações internas (só você vê)</label>
            <textarea id="nota" value={nota ?? v.observacao_interna ?? ''} onChange={(e) => setNota(e.target.value)} placeholder="Ex.: levar escada, portão azul..." />
            {nota !== null && nota !== (v.observacao_interna ?? '') && (
              <button className="btn btn-contorno btn-pequeno" style={{ alignSelf: 'flex-start' }} disabled={ocupado}
                onClick={() => executar(async () => { await api(`/admin/visitas/${id}`, { method: 'PATCH', body: { observacao_interna: nota.trim() || null } }); setNota(null) })}>Salvar anotação</button>
            )}
          </div>

          <ul className="historico" aria-label="Histórico">
            {v.historico.map((h, i) => <li key={i}>{STATUS_VISITA[h.status_para]?.rotulo} em {fmtData(h.alterado_em)} às {fmtHora(h.alterado_em)}</li>)}
          </ul>

          {modo === 'remarcar' && <Remarcar onEscolher={(inicio) => executar(() => api(`/admin/visitas/${id}/remarcar`, { method: 'PATCH', body: { inicio } }))} onCancelar={() => setModo(null)} ocupado={ocupado} />}
          {(modo === 'cancelar' || modo === 'recusar') && (
            <Motivo acao={modo} ocupado={ocupado} onCancelar={() => setModo(null)}
              onConfirmar={(motivo) => mudarStatus(modo === 'cancelar' ? 'cancelada' : 'recusada', motivo)} />
          )}

          {!modo && (
            <div className="barra-acoes">
              {v.status === 'solicitada' && <>
                <button className="btn btn-verde" disabled={ocupado} onClick={() => mudarStatus('confirmada')}>Confirmar visita</button>
                <button className="btn btn-perigo" disabled={ocupado} onClick={() => setModo('recusar')}>Recusar</button>
              </>}
              {v.status === 'confirmada' && <>
                <a className="btn btn-whats" href={linkWhatsApp(v.cliente.telefone, textoConfirmacao)} target="_blank" rel="noreferrer">Enviar confirmação</a>
                <button className="btn btn-escuro" disabled={ocupado} onClick={() => mudarStatus('realizada')}>Marcar como realizada</button>
              </>}
              {['solicitada', 'confirmada'].includes(v.status) && <>
                <button className="btn btn-contorno" onClick={() => setModo('remarcar')}>Remarcar</button>
                <button className="btn btn-perigo" onClick={() => setModo('cancelar')}>Cancelar</button>
              </>}
              {['realizada', 'confirmada'].includes(v.status) && <button className="btn btn-primario" onClick={() => setModo('obra')}>Criar obra / orçamento</button>}
              {v.status === 'solicitada' && <a className="btn btn-contorno" href={linkWhatsApp(v.cliente.telefone)} target="_blank" rel="noreferrer">WhatsApp</a>}
            </div>
          )}
          {modo === 'obra' && <ObraForm visita={v} onFechar={() => setModo(null)} onSalvo={() => { setModo(null); onAlterado?.() }} />}
        </>
      )}
    </Modal>
  )
}

function Remarcar({ onEscolher, onCancelar, ocupado }) {
  const [data, setData] = useState(somaDias(hojeISO(), 1))
  const { dados, carregando } = useDados(() => api('/horarios-disponiveis', { query: { data } }), [data])
  return (
    <div className="cartao" style={{ marginBottom: '1rem' }}>
      <h3 style={{ fontSize: '1rem' }}>Remarcar para</h3>
      <div className="campo"><input type="date" value={data} min={hojeISO()} onChange={(e) => setData(e.target.value)} aria-label="Nova data" /></div>
      {carregando ? <Carregando /> : !dados?.horarios.length ? <Aviso tipo="info">Sem horários livres nesse dia.</Aviso> : (
        <div className="horas">{dados.horarios.map((h) => <button key={h.inicio} className="opcao" disabled={ocupado} onClick={() => onEscolher(h.inicio)}>{h.hora}</button>)}</div>
      )}
      <button className="btn btn-contorno btn-pequeno" style={{ marginTop: '.8rem' }} onClick={onCancelar}>Voltar</button>
    </div>
  )
}

function Motivo({ acao, onConfirmar, onCancelar, ocupado }) {
  const [motivo, setMotivo] = useState('')
  return (
    <div className="cartao" style={{ marginBottom: '1rem' }}>
      <div className="campo">
        <label htmlFor="motivo">Motivo {acao === 'cancelar' ? 'do cancelamento' : 'da recusa'} (opcional)</label>
        <input id="motivo" value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder={acao === 'recusar' ? 'Ex.: fora da área de atendimento' : 'Ex.: cliente desistiu'} />
      </div>
      <div style={{ display: 'flex', gap: '.5rem' }}>
        <button className="btn btn-perigo" disabled={ocupado} onClick={() => onConfirmar(motivo.trim() || undefined)}>{acao === 'cancelar' ? 'Confirmar cancelamento' : 'Confirmar recusa'}</button>
        <button className="btn btn-contorno" onClick={onCancelar}>Voltar</button>
      </div>
    </div>
  )
}
