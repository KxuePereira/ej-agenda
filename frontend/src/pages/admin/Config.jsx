import { useEffect, useState } from 'react'
import { api } from '../../api'
import { Aviso, Carregando, Vazio, useDados, useToast } from '../../components/ui'
import { DIAS_SEMANA, fmtData, fmtHora, hojeISO, mascaraTelefone, fmtTelefone } from '../../util'

export default function Config() {
  const { toast, Toast } = useToast()
  return (
    <>
      <div className="cabecalho"><h1>Ajustes</h1></div>
      <Bloqueios toast={toast} />
      <Empresa toast={toast} />
      <Horarios toast={toast} />
      <Servicos toast={toast} />
      <Senha toast={toast} />
      <Toast />
    </>
  )
}

function Bloqueios({ toast }) {
  const { dados, carregando, recarregar } = useDados(() => api('/admin/bloqueios'))
  const [f, setF] = useState({ data: hojeISO(), diaTodo: true, de: '06:00', ate: '12:00', motivo: '' })
  const [erro, setErro] = useState('')

  const adicionar = async (e) => {
    e.preventDefault(); setErro('')
    const de = f.diaTodo ? '00:00' : f.de
    const ate = f.diaTodo ? '23:59' : f.ate
    try {
      const r = await api('/admin/bloqueios', { method: 'POST', body: { inicio: `${f.data}T${de}:00-03:00`, fim: `${f.data}T${ate}:00-03:00`, motivo: f.motivo.trim() || undefined } })
      toast(r.visitas_em_conflito.length ? `Bloqueado. Atenção: ${r.visitas_em_conflito.length} visita(s) nesse horário para remarcar.` : 'Horário bloqueado', r.visitas_em_conflito.length ? 'erro' : 'ok')
      setF({ ...f, motivo: '' }); recarregar()
    } catch (err) { setErro(err.message) }
  }
  const remover = async (id) => { await api(`/admin/bloqueios/${id}`, { method: 'DELETE' }); toast('Bloqueio removido'); recarregar() }

  return (
    <section className="cartao">
      <h2 style={{ fontSize: '1.1rem' }}>Folgas e bloqueios</h2>
      <p style={{ color: 'var(--texto-2)' }}>Dias ou horários em que você não pode receber visitas.</p>
      <Aviso>{erro}</Aviso>
      <form onSubmit={adicionar}>
        <div className="linha-campos">
          <div className="campo"><label htmlFor="bdata">Data</label><input id="bdata" type="date" min={hojeISO()} value={f.data} onChange={(e) => setF({ ...f, data: e.target.value })} required /></div>
          <div className="campo"><label htmlFor="bmot">Motivo</label><input id="bmot" placeholder="Ex.: feriado, consulta" value={f.motivo} onChange={(e) => setF({ ...f, motivo: e.target.value })} /></div>
        </div>
        <label className="check" style={{ marginBottom: '.8rem' }}><input type="checkbox" checked={f.diaTodo} onChange={(e) => setF({ ...f, diaTodo: e.target.checked })} /> Dia inteiro</label>
        {!f.diaTodo && (
          <div className="linha-campos">
            <div className="campo"><label htmlFor="bde">Das</label><input id="bde" type="time" value={f.de} onChange={(e) => setF({ ...f, de: e.target.value })} /></div>
            <div className="campo"><label htmlFor="bate">Até</label><input id="bate" type="time" value={f.ate} onChange={(e) => setF({ ...f, ate: e.target.value })} /></div>
          </div>
        )}
        <button className="btn btn-escuro">Bloquear</button>
      </form>
      <h3 style={{ fontSize: '.95rem', marginTop: '1.2rem' }}>Próximos bloqueios</h3>
      {carregando && !dados ? <Carregando /> : !dados?.length ? <Vazio>Nenhum bloqueio futuro.</Vazio> : (
        <ul className="lista">
          {dados.map((b) => (
            <li key={b.id}>
              <div className="principal"><strong>{fmtData(b.inicio, { weekday: 'short', day: '2-digit', month: '2-digit' })} · {fmtHora(b.inicio)}–{fmtHora(b.fim)}</strong><small>{b.motivo || 'Sem motivo'}</small></div>
              <button className="btn btn-perigo btn-pequeno" onClick={() => remover(b.id)}>Remover</button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

function Empresa({ toast }) {
  const { dados } = useDados(() => api('/admin/config'))
  const [f, setF] = useState(null)
  const [erro, setErro] = useState('')
  useEffect(() => {
    if (dados) setF({ ...dados.empresa, whatsapp: dados.empresa.whatsapp ? fmtTelefone(dados.empresa.whatsapp) : '' })
  }, [dados])
  if (!f) return <section className="cartao"><Carregando /></section>

  const salvar = async (e) => {
    e.preventDefault(); setErro('')
    try {
      await api('/admin/config/empresa', { method: 'PATCH', body: {
        nome: f.nome, whatsapp: f.whatsapp || null, regiao_atendimento: f.regiao_atendimento || null,
        duracao_visita_min: Number(f.duracao_visita_min), antecedencia_min_horas: Number(f.antecedencia_min_horas),
      } })
      toast('Dados salvos')
    } catch (err) { setErro(err.message) }
  }
  return (
    <section className="cartao">
      <h2 style={{ fontSize: '1.1rem' }}>Dados da empresa</h2>
      <Aviso>{erro}</Aviso>
      <form onSubmit={salvar}>
        <div className="linha-campos">
          <div className="campo"><label htmlFor="enome">Nome</label><input id="enome" value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} required /></div>
          <div className="campo"><label htmlFor="ewa">WhatsApp</label><input id="ewa" type="tel" value={f.whatsapp} onChange={(e) => setF({ ...f, whatsapp: mascaraTelefone(e.target.value) })} placeholder="(11) 90000-0000" /><span className="dica">Aparece no site para os clientes</span></div>
        </div>
        <div className="campo"><label htmlFor="ereg">Região de atendimento</label><input id="ereg" value={f.regiao_atendimento || ''} onChange={(e) => setF({ ...f, regiao_atendimento: e.target.value })} /></div>
        <div className="linha-campos">
          <div className="campo"><label htmlFor="edur">Duração da visita (minutos)</label><input id="edur" type="number" min="15" max="480" step="15" value={f.duracao_visita_min} onChange={(e) => setF({ ...f, duracao_visita_min: e.target.value })} /></div>
          <div className="campo"><label htmlFor="eant">Antecedência mínima (horas)</label><input id="eant" type="number" min="0" max="168" value={f.antecedencia_min_horas} onChange={(e) => setF({ ...f, antecedencia_min_horas: e.target.value })} /><span className="dica">Evita pedidos em cima da hora</span></div>
        </div>
        <button className="btn btn-escuro">Salvar</button>
      </form>
    </section>
  )
}

function Horarios({ toast }) {
  const { dados } = useDados(() => api('/admin/config'))
  const [lista, setLista] = useState(null)
  const [erro, setErro] = useState('')
  useEffect(() => { if (dados) setLista(dados.horarios) }, [dados])
  if (!lista) return null
  const mudar = (i, campo, valor) => setLista(lista.map((h, j) => (j === i ? { ...h, [campo]: valor } : h)))
  const salvar = async () => {
    setErro('')
    try { setLista(await api('/admin/config/horarios', { method: 'PUT', body: lista })); toast('Horários salvos') } catch (err) { setErro(err.message) }
  }
  return (
    <section className="cartao">
      <h2 style={{ fontSize: '1.1rem' }}>Horário de atendimento</h2>
      <Aviso>{erro}</Aviso>
      <ul className="lista">
        {lista.map((h, i) => (
          <li key={h.dia_semana} style={{ flexWrap: 'wrap' }}>
            <label className="check" style={{ minWidth: 120 }}><input type="checkbox" checked={h.ativo} onChange={(e) => mudar(i, 'ativo', e.target.checked)} /> {DIAS_SEMANA[h.dia_semana]}</label>
            <div style={{ display: 'flex', gap: '.5rem', alignItems: 'center' }}>
              <input type="time" aria-label={`Início ${DIAS_SEMANA[h.dia_semana]}`} value={h.hora_inicio} disabled={!h.ativo} onChange={(e) => mudar(i, 'hora_inicio', e.target.value)} style={{ width: 150 }} />
              às
              <input type="time" aria-label={`Fim ${DIAS_SEMANA[h.dia_semana]}`} value={h.hora_fim} disabled={!h.ativo} onChange={(e) => mudar(i, 'hora_fim', e.target.value)} style={{ width: 150 }} />
            </div>
          </li>
        ))}
      </ul>
      <button className="btn btn-escuro" onClick={salvar} style={{ marginTop: '.8rem' }}>Salvar horários</button>
    </section>
  )
}

function Servicos({ toast }) {
  const { dados, recarregar } = useDados(() => api('/admin/servicos'))
  const [novo, setNovo] = useState({ nome: '', descricao: '' })
  const [erro, setErro] = useState('')
  const alternar = async (s) => { await api(`/admin/servicos/${s.id}`, { method: 'PATCH', body: { ativo: !s.ativo } }); toast(s.ativo ? 'Serviço ocultado do site' : 'Serviço visível no site'); recarregar() }
  const criar = async (e) => {
    e.preventDefault(); setErro('')
    try { await api('/admin/servicos', { method: 'POST', body: { nome: novo.nome.trim(), descricao: novo.descricao.trim() || null } }); setNovo({ nome: '', descricao: '' }); toast('Serviço adicionado'); recarregar() }
    catch (err) { setErro(err.message) }
  }
  return (
    <section className="cartao">
      <h2 style={{ fontSize: '1.1rem' }}>Serviços oferecidos</h2>
      {!dados ? <Carregando /> : (
        <ul className="lista">
          {dados.map((s) => (
            <li key={s.id}>
              <div className="principal"><strong style={{ opacity: s.ativo ? 1 : .5 }}>{s.nome}</strong><small>{s.descricao}</small></div>
              <button className={`btn btn-pequeno ${s.ativo ? 'btn-contorno' : 'btn-escuro'}`} onClick={() => alternar(s)}>{s.ativo ? 'Ocultar' : 'Mostrar'}</button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={criar} style={{ marginTop: '1rem' }}>
        <Aviso>{erro}</Aviso>
        <div className="linha-campos">
          <div className="campo"><label htmlFor="snome">Novo serviço</label><input id="snome" value={novo.nome} onChange={(e) => setNovo({ ...novo, nome: e.target.value })} required minLength={2} placeholder="Ex.: Gesso e drywall" /></div>
          <div className="campo"><label htmlFor="sdesc">Descrição</label><input id="sdesc" value={novo.descricao} onChange={(e) => setNovo({ ...novo, descricao: e.target.value })} /></div>
        </div>
        <button className="btn btn-contorno">Adicionar serviço</button>
      </form>
    </section>
  )
}

function Senha({ toast }) {
  const [f, setF] = useState({ senha_atual: '', nova_senha: '' })
  const [erro, setErro] = useState('')
  const salvar = async (e) => {
    e.preventDefault(); setErro('')
    try { await api('/auth/senha', { method: 'PATCH', body: f }); setF({ senha_atual: '', nova_senha: '' }); toast('Senha alterada') } catch (err) { setErro(err.message) }
  }
  return (
    <section className="cartao">
      <h2 style={{ fontSize: '1.1rem' }}>Trocar senha</h2>
      <Aviso>{erro}</Aviso>
      <form onSubmit={salvar}>
        <div className="linha-campos">
          <div className="campo"><label htmlFor="sa">Senha atual</label><input id="sa" type="password" autoComplete="current-password" value={f.senha_atual} onChange={(e) => setF({ ...f, senha_atual: e.target.value })} required /></div>
          <div className="campo"><label htmlFor="sn">Nova senha</label><input id="sn" type="password" autoComplete="new-password" minLength={8} value={f.nova_senha} onChange={(e) => setF({ ...f, nova_senha: e.target.value })} required /><span className="dica">Mínimo de 8 caracteres</span></div>
        </div>
        <button className="btn btn-escuro">Alterar senha</button>
      </form>
    </section>
  )
}
