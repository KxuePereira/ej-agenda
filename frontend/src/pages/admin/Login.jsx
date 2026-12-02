import { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth'
import { Aviso } from '../../components/ui'
import Marca from '../../components/Marca'

export default function Login() {
  const { usuario, entrar } = useAuth()
  const navegar = useNavigate()
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [erro, setErro] = useState('')
  const [enviando, setEnviando] = useState(false)

  if (usuario) return <Navigate to="/painel" replace />

  const enviar = async (e) => {
    e.preventDefault()
    setErro(''); setEnviando(true)
    try { await entrar(email, senha); navegar('/painel') } catch (err) { setErro(err.message) } finally { setEnviando(false) }
  }

  return (
    <div className="login-tela">
      <form className="login-caixa" onSubmit={enviar}>
        <Marca subtitulo="Painel do prestador" />
        <Aviso>{erro}</Aviso>
        <div className="campo">
          <label htmlFor="email">E-mail</label>
          <input id="email" type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required />
        </div>
        <div className="campo">
          <label htmlFor="senha">Senha</label>
          <input id="senha" type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required />
        </div>
        <button className="btn btn-escuro btn-bloco" disabled={enviando}>{enviando ? 'Entrando...' : 'Entrar'}</button>
      </form>
    </div>
  )
}
