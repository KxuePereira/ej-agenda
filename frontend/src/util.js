const TZ = 'America/Sao_Paulo'

export const fmtData = (v, opts = {}) =>
  new Date(v).toLocaleDateString('pt-BR', { timeZone: TZ, ...opts })

export const fmtHora = (v) =>
  new Date(v).toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' })

export const fmtDataHora = (v) => `${fmtData(v, { weekday: 'short', day: '2-digit', month: '2-digit' })} às ${fmtHora(v)}`

/** "2026-12-07" → "seg., 07/12" sem problema de fuso */
export const fmtDia = (iso, opts = { weekday: 'short', day: '2-digit', month: '2-digit' }) =>
  new Date(`${iso}T12:00:00-03:00`).toLocaleDateString('pt-BR', { timeZone: TZ, ...opts })

export const fmtMoeda = (v) =>
  v === null || v === undefined ? '—' : Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

export const fmtTelefone = (t) => {
  const d = String(t || '').replace(/\D/g, '')
  if (d.length === 11) return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
  if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return t
}

/** Máscara de telefone enquanto digita */
export const mascaraTelefone = (v) => {
  const d = v.replace(/\D/g, '').slice(0, 11)
  if (d.length <= 2) return d.length ? `(${d}` : ''
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`
}

export const mascaraCep = (v) => {
  const d = v.replace(/\D/g, '').slice(0, 8)
  return d.length > 5 ? `${d.slice(0, 5)}-${d.slice(5)}` : d
}

export const linkWhatsApp = (telefone, texto = '') => {
  let d = String(telefone || '').replace(/\D/g, '')
  if (d.length <= 11) d = '55' + d
  return `https://wa.me/${d}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`
}

/** Data de hoje (AAAA-MM-DD) no fuso de São Paulo */
export const hojeISO = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ })

export const somaDias = (iso, n) => {
  const d = new Date(`${iso}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** Segunda-feira da semana de uma data */
export const inicioSemana = (iso) => {
  const dow = new Date(`${iso}T12:00:00Z`).getUTCDay()
  return somaDias(iso, dow === 0 ? -6 : 1 - dow)
}

/** Data (AAAA-MM-DD) de um timestamp no fuso local de SP */
export const diaDe = (ts) => new Date(ts).toLocaleDateString('en-CA', { timeZone: TZ })

export const STATUS_VISITA = {
  solicitada: { rotulo: 'Pendente', cor: 'amarelo' },
  confirmada: { rotulo: 'Confirmada', cor: 'azul' },
  realizada: { rotulo: 'Realizada', cor: 'verde' },
  cancelada: { rotulo: 'Cancelada', cor: 'cinza' },
  recusada: { rotulo: 'Recusada', cor: 'vermelho' },
}

export const STATUS_OBRA = {
  orcamento: { rotulo: 'Orçamento', cor: 'amarelo' },
  aprovada: { rotulo: 'Aprovada', cor: 'azul' },
  em_andamento: { rotulo: 'Em andamento', cor: 'laranja' },
  concluida: { rotulo: 'Concluída', cor: 'verde' },
  cancelada: { rotulo: 'Cancelada', cor: 'cinza' },
}

export const DIAS_SEMANA = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']
