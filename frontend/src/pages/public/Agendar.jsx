import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../api'
import { Aviso, Carregando, useDados } from '../../components/ui'
import Marca, { IconeWhats } from '../../components/Marca'
import { fmtDia, fmtDataHora, hojeISO, somaDias, mascaraTelefone, mascaraCep, linkWhatsApp } from '../../util'

const TITULOS = ['Qual serviço você precisa?', 'Escolha o dia e o horário', 'Onde será o serviço?', 'Seus dados de contato']

const enderecoVazio = { cep: '', logradouro: '', numero: '', complemento: '', bairro: '', cidade: 'São Paulo', uf: 'SP', zona_norte: true, referencia: '' }

export default function Agendar() {
  const [etapa, setEtapa] = useState(0)
  const [servico, setServico] = useState(null)
  const [dia, setDia] = useState(null)
  const [horario, setHorario] = useState(null)
  const [endereco, setEndereco] = useState(enderecoVazio)
  const [cliente, setCliente] = useState({ nome: '', telefone: '', email: '' })
  const [descricao, setDescricao] = useState('')
  const [isca, setIsca] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [concluido, setConcluido] = useState(null)

  const { dados: empresa } = useDados(() => api('/empresa'))
  const { dados: servicos, carregando: carregandoServicos, erro: erroServicos } = useDados(() => api('/servicos'))
  const hoje = hojeISO()
  const dias = useDados(() => api('/dias-disponiveis', { query: { inicio: hoje, fim: somaDias(hoje, 30) } }), [hoje])
  const horarios = useDados(() => (dia ? api('/horarios-disponiveis', { query: { data: dia } }) : Promise.resolve(null)), [dia])

  useEffect(() => { window.scrollTo({ top: 0, behavior: 'smooth' }) }, [etapa])

  // Preenche o endereço pelo CEP (ViaCEP); se falhar, o cliente digita normalmente
  const buscarCep = async (cep) => {
    const d = cep.replace(/\D/g, '')
    if (d.length !== 8) return
    try {
      const r = await fetch(`https://viacep.com.br/ws/${d}/json/`)
      const j = await r.json()
      if (!j.erro) setEndereco((e) => ({ ...e, logradouro: j.logradouro || e.logradouro, bairro: j.bairro || e.bairro, cidade: j.localidade || e.cidade, uf: j.uf || e.uf }))
    } catch { /* sem problema: preenchimento manual */ }
  }

  const podeAvancar = [
    Boolean(servico),
    Boolean(horario),
    endereco.logradouro.trim().length >= 3 && endereco.numero.trim() && endereco.bairro.trim().length >= 2,
    cliente.nome.trim().length >= 2 && cliente.telefone.replace(/\D/g, '').length >= 10,
  ][etapa]

  const enviar = async () => {
    setErro(''); setEnviando(true)
    try {
      const corpo = {
        servico_id: servico.id,
        inicio: horario.inicio,
        descricao: descricao.trim() || undefined,
        cliente: { nome: cliente.nome.trim(), telefone: cliente.telefone, email: cliente.email.trim() || undefined },
        endereco: Object.fromEntries(Object.entries(endereco).filter(([, v]) => v !== '')),
        site: isca || undefined,
      }
      const r = await api('/agendamentos', { method: 'POST', body: corpo })
      setConcluido(r.visita)
    } catch (e) {
      if (e.status === 409) {
        setErro('Esse horário acabou de ser ocupado. Escolha outro, por favor.')
        setHorario(null); horarios.recarregar(); dias.recarregar(); setEtapa(1)
      } else {
        setErro(e.detalhes?.[0] ? `${e.message}: verifique o campo "${e.detalhes[0].campo}".` : e.message)
      }
    } finally { setEnviando(false) }
  }

  if (concluido) {
    const msg = `Olá! Acabei de agendar uma visita pelo site: ${servico.nome}, ${fmtDataHora(concluido.inicio)}. Meu nome é ${cliente.nome}.`
    return (
      <Layout>
        <div className="cartao sucesso">
          <div className="check-grande" aria-hidden="true">✓</div>
          <h1>Pedido enviado!</h1>
          <p>Sua visita para <strong>{servico.nome}</strong> foi solicitada para <strong>{fmtDataHora(concluido.inicio)}</strong>.</p>
          <p>Em breve você recebe a confirmação pelo WhatsApp.</p>
          <div style={{ display: 'flex', gap: '.6rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            {empresa?.whatsapp && <a className="btn btn-whats" href={linkWhatsApp(empresa.whatsapp, msg)} target="_blank" rel="noreferrer"><span style={{ width: 20, display: 'inline-flex' }}><IconeWhats /></span>Avisar pelo WhatsApp</a>}
            <Link className="btn btn-contorno" to="/">Voltar ao início</Link>
          </div>
        </div>
      </Layout>
    )
  }

  return (
    <Layout>
      <ol className="etapas" aria-label={`Etapa ${etapa + 1} de 4`}>
        {TITULOS.map((t, i) => <li key={t} className={i <= etapa ? 'feita' : ''} />)}
      </ol>
      <div className="etapa-titulo">Etapa {etapa + 1} de 4</div>
      <h1 style={{ fontSize: '1.6rem' }}>{TITULOS[etapa]}</h1>
      <Aviso>{erro}</Aviso>

      {etapa === 0 && (
        carregandoServicos ? <Carregando /> : erroServicos ? <Aviso>{erroServicos}</Aviso> : (
          <div className="opcoes">
            {servicos.map((s) => (
              <button key={s.id} type="button" className={`opcao ${servico?.id === s.id ? 'ativa' : ''}`} onClick={() => setServico(s)} aria-pressed={servico?.id === s.id}>
                <strong>{s.nome}</strong><small>{s.descricao}</small>
              </button>
            ))}
          </div>
        )
      )}

      {etapa === 1 && (
        <>
          <p className="intro" style={{ color: 'var(--texto-2)' }}>A visita dura cerca de {Math.round((empresa?.duracao_visita_min || 120) / 60)} horas. Só aparecem os horários livres.</p>
          {dias.carregando ? <Carregando texto="Buscando dias livres..." /> : !dias.dados?.length ? (
            <Aviso tipo="info">Não há horários livres nos próximos 30 dias. Fale com a gente pelo WhatsApp.</Aviso>
          ) : (
            <div className="dias" role="listbox" aria-label="Dias disponíveis">
              {dias.dados.map((d) => (
                <button key={d.data} type="button" role="option" aria-selected={dia === d.data}
                  className={`opcao dia ${dia === d.data ? 'ativa' : ''}`} onClick={() => { setDia(d.data); setHorario(null) }}>
                  <span className="sem">{fmtDia(d.data, { weekday: 'short' }).replace('.', '')}</span>
                  <span className="num">{fmtDia(d.data, { day: '2-digit' })}</span>
                  <span className="mes">{fmtDia(d.data, { month: 'short' }).replace('.', '')}</span>
                </button>
              ))}
            </div>
          )}
          {dia && (
            <>
              <h2 style={{ fontSize: '1.05rem', marginTop: '1rem' }}>Horários em {fmtDia(dia, { weekday: 'long', day: '2-digit', month: 'long' })}</h2>
              {horarios.carregando ? <Carregando /> : !horarios.dados?.horarios.length ? <Aviso tipo="info">Esse dia lotou. Escolha outro.</Aviso> : (
                <div className="horas">
                  {horarios.dados.horarios.map((h) => (
                    <button key={h.inicio} type="button" className={`opcao ${horario?.inicio === h.inicio ? 'ativa' : ''}`} onClick={() => setHorario(h)} aria-pressed={horario?.inicio === h.inicio}>{h.hora}</button>
                  ))}
                </div>
              )}
            </>
          )}
        </>
      )}

      {etapa === 2 && (
        <div className="cartao">
          <div className="linha-campos">
            <div className="campo">
              <label htmlFor="cep">CEP</label>
              <input id="cep" inputMode="numeric" autoComplete="postal-code" value={endereco.cep} placeholder="00000-000"
                onChange={(e) => { const v = mascaraCep(e.target.value); setEndereco({ ...endereco, cep: v }); buscarCep(v) }} />
              <span className="dica">Preenche o endereço automaticamente</span>
            </div>
            <div className="campo">
              <label htmlFor="bairro">Bairro *</label>
              <input id="bairro" value={endereco.bairro} onChange={(e) => setEndereco({ ...endereco, bairro: e.target.value })} />
            </div>
          </div>
          <div className="campo">
            <label htmlFor="rua">Rua / Avenida *</label>
            <input id="rua" autoComplete="address-line1" value={endereco.logradouro} onChange={(e) => setEndereco({ ...endereco, logradouro: e.target.value })} />
          </div>
          <div className="linha-campos">
            <div className="campo">
              <label htmlFor="numero">Número *</label>
              <input id="numero" value={endereco.numero} onChange={(e) => setEndereco({ ...endereco, numero: e.target.value })} />
            </div>
            <div className="campo">
              <label htmlFor="compl">Complemento</label>
              <input id="compl" placeholder="Apto, bloco, casa 2..." value={endereco.complemento} onChange={(e) => setEndereco({ ...endereco, complemento: e.target.value })} />
            </div>
          </div>
          <div className="linha-campos">
            <div className="campo">
              <label htmlFor="cidade">Cidade</label>
              <input id="cidade" value={endereco.cidade} onChange={(e) => setEndereco({ ...endereco, cidade: e.target.value })} />
            </div>
            <div className="campo">
              <label htmlFor="ref">Ponto de referência</label>
              <input id="ref" value={endereco.referencia} onChange={(e) => setEndereco({ ...endereco, referencia: e.target.value })} />
            </div>
          </div>
          <label className="check"><input type="checkbox" checked={endereco.zona_norte} onChange={(e) => setEndereco({ ...endereco, zona_norte: e.target.checked })} /> O endereço fica na Zona Norte</label>
          {!endereco.zona_norte && <Aviso tipo="info">Atendemos outras regiões mediante consulta. Vamos confirmar a disponibilidade com você.</Aviso>}
        </div>
      )}

      {etapa === 3 && (
        <>
          <div className="cartao">
            <div className="campo">
              <label htmlFor="nome">Seu nome *</label>
              <input id="nome" autoComplete="name" value={cliente.nome} onChange={(e) => setCliente({ ...cliente, nome: e.target.value })} />
            </div>
            <div className="linha-campos">
              <div className="campo">
                <label htmlFor="tel">WhatsApp *</label>
                <input id="tel" type="tel" inputMode="tel" autoComplete="tel" placeholder="(11) 90000-0000" value={cliente.telefone} onChange={(e) => setCliente({ ...cliente, telefone: mascaraTelefone(e.target.value) })} />
              </div>
              <div className="campo">
                <label htmlFor="email">E-mail (opcional)</label>
                <input id="email" type="email" autoComplete="email" value={cliente.email} onChange={(e) => setCliente({ ...cliente, email: e.target.value })} />
              </div>
            </div>
            <div className="campo">
              <label htmlFor="desc">Conte um pouco sobre o serviço</label>
              <textarea id="desc" placeholder="Ex.: pintar sala e dois quartos, paredes com algumas rachaduras" value={descricao} onChange={(e) => setDescricao(e.target.value)} maxLength={2000} />
            </div>
            <div className="isca" aria-hidden="true">
              <label htmlFor="site">Não preencha</label>
              <input id="site" tabIndex={-1} autoComplete="off" value={isca} onChange={(e) => setIsca(e.target.value)} />
            </div>
          </div>
          <div className="resumo-pedido" style={{ marginTop: '1rem' }}>
            <dl>
              <dt>Serviço</dt><dd>{servico?.nome}</dd>
              <dt>Visita</dt><dd>{horario && fmtDataHora(horario.inicio)}</dd>
              <dt>Endereço</dt><dd>{endereco.logradouro}, {endereco.numero}{endereco.complemento && ` – ${endereco.complemento}`} – {endereco.bairro}</dd>
            </dl>
          </div>
        </>
      )}

      <div className="navegacao-etapas">
        {etapa > 0 ? <button type="button" className="btn btn-contorno" onClick={() => { setErro(''); setEtapa(etapa - 1) }}>Voltar</button> : <Link className="btn btn-contorno" to="/">Cancelar</Link>}
        {etapa < 3
          ? <button type="button" className="btn btn-primario" disabled={!podeAvancar} onClick={() => { setErro(''); setEtapa(etapa + 1) }}>Continuar</button>
          : <button type="button" className="btn btn-primario" disabled={!podeAvancar || enviando} onClick={enviar}>{enviando ? 'Enviando...' : 'Confirmar agendamento'}</button>}
      </div>
    </Layout>
  )
}

function Layout({ children }) {
  return (
    <>
      <header className="topo-site"><div className="conteudo"><Marca /></div></header>
      <main className="agendar">{children}</main>
    </>
  )
}
