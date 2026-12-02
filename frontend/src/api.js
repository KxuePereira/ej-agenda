const BASE = import.meta.env.VITE_API_URL || '/api'
const CHAVE_TOKEN = 'ej_token'

export const tokenStore = {
  get: () => { try { return localStorage.getItem(CHAVE_TOKEN) } catch { return null } },
  set: (t) => { try { localStorage.setItem(CHAVE_TOKEN, t) } catch { /* sem armazenamento */ } },
  clear: () => { try { localStorage.removeItem(CHAVE_TOKEN) } catch { /* sem armazenamento */ } },
}

export class ApiError extends Error {
  constructor(status, corpo) {
    super(corpo?.erro || 'Não foi possível completar a ação')
    this.status = status
    this.detalhes = corpo?.detalhes
  }
}

// Evento disparado quando a sessão expira (o painel volta para o login)
export const SESSAO_EXPIRADA = 'ej:sessao-expirada'

export async function api(caminho, { method = 'GET', body, query } = {}) {
  const url = new URL(BASE + caminho, window.location.origin)
  if (query) Object.entries(query).forEach(([k, v]) => v !== undefined && v !== '' && v !== null && url.searchParams.set(k, v))
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const token = tokenStore.get()
  if (token) headers.Authorization = `Bearer ${token}`

  let resp
  try {
    resp = await fetch(url, { method, headers, body: body !== undefined ? JSON.stringify(body) : undefined })
  } catch {
    throw new ApiError(0, { erro: 'Sem conexão com o servidor. Verifique sua internet.' })
  }
  if (resp.status === 204) return null
  const corpo = await resp.json().catch(() => null)
  if (!resp.ok) {
    if (resp.status === 401 && token && caminho !== '/auth/login') window.dispatchEvent(new Event(SESSAO_EXPIRADA))
    throw new ApiError(resp.status, corpo)
  }
  return corpo
}
