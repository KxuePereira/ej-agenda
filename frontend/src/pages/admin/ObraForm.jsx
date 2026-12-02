import { useState } from 'react'
import { api } from '../../api'
import { Aviso } from '../../components/ui'
import { STATUS_OBRA, fmtDataHora, hojeISO, somaDias, diaDe } from '../../util'

/** Formulário de obra: criação a partir de uma visita ou edição de uma obra existente */
export default function ObraForm({ visita, obra, onFechar, onSalvo }) {
  // Sugestão de início: dia seguinte à visita (ou hoje, se a visita já passou)
  const sugestao = visita ? [somaDias(diaDe(visita.inicio), 1), hojeISO()].sort()[1] : hojeISO()
  const [f, setF] = useState(() => ({
    titulo: obra?.titulo ?? (visita ? `${visita.servico.nome} – ${visita.cliente.nome}` : ''),
    data_inicio: obra?.data_inicio ?? sugestao,
    data_fim: obra?.data_fim ?? sugestao,
    valor_orcado: obra?.valor_orcado ?? '',
    status: obra?.status ?? 'orcamento',
    bloqueia_agenda: obra?.bloqueia_agenda ?? true,
    descricao: obra?.descricao ?? visita?.descricao_cliente ?? '',
    observacoes: obra?.observacoes ?? '',
  }))
  const [erro, setErro] = useState('')
  const [conflitos, setConflitos] = useState(null)
  const [ocupado, setOcupado] = useState(false)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  const salvar = async (e) => {
    e.preventDefault()
    setErro(''); setOcupado(true)
    const corpo = { ...f, valor_orcado: f.valor_orcado === '' ? null : Number(f.valor_orcado), descricao: f.descricao.trim() || null, observacoes: f.observacoes.trim() || null }
    try {
      const r = obra
        ? await api(`/admin/obras/${obra.id}`, { method: 'PATCH', body: corpo })
        : await api('/admin/obras', { method: 'POST', body: { ...corpo, visita_id: visita.id } })
      if (r.visitas_em_conflito?.length) setConflitos(r.visitas_em_conflito)
      else onSalvo(r)
    } catch (err) { setErro(err.message) } finally { setOcupado(false) }
  }

  if (conflitos) return (
    <div className="cartao">
      <Aviso tipo="info">Obra salva. Atenção: existem visitas marcadas nos dias dessa obra. Remarque-as na tela de Visitas:</Aviso>
      <ul>{conflitos.map((c) => <li key={c.id}>{c.cliente} – {fmtDataHora(c.inicio)}</li>)}</ul>
      <button className="btn btn-escuro" onClick={() => onSalvo()}>Entendi</button>
    </div>
  )

  return (
    <form className="cartao" onSubmit={salvar} style={{ marginTop: visita ? '1rem' : 0 }}>
      {visita && <h3 style={{ fontSize: '1rem' }}>Nova obra</h3>}
      <Aviso>{erro}</Aviso>
      <div className="campo"><label htmlFor="titulo">Título *</label><input id="titulo" value={f.titulo} onChange={set('titulo')} required minLength={3} /></div>
      <div className="linha-campos">
        <div className="campo"><label htmlFor="ini">Início *</label><input id="ini" type="date" value={f.data_inicio} onChange={set('data_inicio')} required /></div>
        <div className="campo"><label htmlFor="fim">Fim previsto *</label><input id="fim" type="date" value={f.data_fim} min={f.data_inicio} onChange={set('data_fim')} required /></div>
      </div>
      <div className="linha-campos">
        <div className="campo"><label htmlFor="valor">Valor orçado (R$)</label><input id="valor" type="number" min="0" step="0.01" inputMode="decimal" value={f.valor_orcado} onChange={set('valor_orcado')} /></div>
        <div className="campo"><label htmlFor="st">Situação</label>
          <select id="st" value={f.status} onChange={set('status')}>{Object.entries(STATUS_OBRA).map(([k, s]) => <option key={k} value={k}>{s.rotulo}</option>)}</select>
        </div>
      </div>
      <label className="check" style={{ marginBottom: '1rem' }}><input type="checkbox" checked={f.bloqueia_agenda} onChange={set('bloqueia_agenda')} /> Reservar esses dias na agenda (não aceitar visitas)</label>
      <div className="campo"><label htmlFor="desc">Descrição do serviço</label><textarea id="desc" value={f.descricao} onChange={set('descricao')} /></div>
      <div className="campo"><label htmlFor="obs">Observações (materiais, combinados...)</label><textarea id="obs" value={f.observacoes} onChange={set('observacoes')} /></div>
      <div style={{ display: 'flex', gap: '.5rem' }}>
        <button className="btn btn-primario" disabled={ocupado}>{ocupado ? 'Salvando...' : 'Salvar obra'}</button>
        <button type="button" className="btn btn-contorno" onClick={onFechar}>Cancelar</button>
      </div>
    </form>
  )
}
