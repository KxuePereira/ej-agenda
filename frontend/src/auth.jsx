import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { api, tokenStore, SESSAO_EXPIRADA } from './api'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [usuario, setUsuario] = useState(null)
  const [carregando, setCarregando] = useState(() => Boolean(tokenStore.get()))

  useEffect(() => {
    if (!tokenStore.get()) return
    api('/auth/me')
      .then(setUsuario)
      .catch(() => tokenStore.clear())
      .finally(() => setCarregando(false))
  }, [])

  const sair = useCallback(() => { tokenStore.clear(); setUsuario(null) }, [])

  useEffect(() => {
    window.addEventListener(SESSAO_EXPIRADA, sair)
    return () => window.removeEventListener(SESSAO_EXPIRADA, sair)
  }, [sair])

  const entrar = async (email, senha) => {
    const r = await api('/auth/login', { method: 'POST', body: { email, senha } })
    tokenStore.set(r.token)
    setUsuario(r.usuario)
  }

  return <AuthContext.Provider value={{ usuario, carregando, entrar, sair }}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export const useAuth = () => useContext(AuthContext)
