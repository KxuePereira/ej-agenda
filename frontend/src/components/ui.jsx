import { useEffect, useState, useCallback } from 'react'
import { STATUS_VISITA, STATUS_OBRA } from '../util'

export function Badge({ status, tipo = 'visita' }) {
  const s = (tipo === 'obra' ? STATUS_OBRA : STATUS_VISITA)[status] || { rotulo: status, cor: 'cinza' }
  return <span className={`badge badge-${s.cor}`}>{s.rotulo}</span>
}

export function Modal({ titulo, aberto, onFechar, children, largo }) {
  useEffect(() => {
    if (!aberto) return
    const esc = (e) => e.key === 'Escape' && onFechar()
    document.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = '' }
  }, [aberto, onFechar])
  if (!aberto) return null
  return (
    <div className="modal-fundo" onMouseDown={(e) => e.target === e.currentTarget && onFechar()}>
      <div className={`modal ${largo ? 'modal-largo' : ''}`} role="dialog" aria-modal="true" aria-label={titulo}>
        <header className="modal-topo">
          <h2>{titulo}</h2>
          <button className="btn-icone" onClick={onFechar} aria-label="Fechar">✕</button>
        </header>
        <div className="modal-corpo">{children}</div>
      </div>
    </div>
  )
}

export function Aviso({ tipo = 'erro', children }) {
  if (!children) return null
  return <div className={`aviso aviso-${tipo}`} role={tipo === 'erro' ? 'alert' : 'status'}>{children}</div>
}

export function Carregando({ texto = 'Carregando...' }) {
  return <div className="carregando"><span className="spinner" aria-hidden="true" />{texto}</div>
}

export function Vazio({ children }) {
  return <div className="vazio">{children}</div>
}

/** Hook para buscar dados da API com estado de carregamento e erro */
export function useDados(fn, deps = []) {
  const [estado, setEstado] = useState({ dados: null, erro: null, carregando: true })
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const recarregar = useCallback(() => {
    setEstado((s) => ({ ...s, carregando: true }))
    return fn()
      .then((dados) => setEstado({ dados, erro: null, carregando: false }))
      .catch((erro) => setEstado({ dados: null, erro: erro.message, carregando: false }))
  }, deps)
  useEffect(() => { recarregar() }, [recarregar])
  return { ...estado, recarregar }
}

/** Pequena notificação no canto da tela */
export function useToast() {
  const [msg, setMsg] = useState(null)
  useEffect(() => {
    if (!msg) return
    const t = setTimeout(() => setMsg(null), 3200)
    return () => clearTimeout(t)
  }, [msg])
  const Toast = () => (msg ? <div className={`toast toast-${msg.tipo}`} role="status">{msg.texto}</div> : null)
  return { toast: (texto, tipo = 'ok') => setMsg({ texto, tipo }), Toast }
}
