import { useEffect, useState } from 'react'
import { NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../auth'
import { api } from '../../api'
import { Carregando } from '../../components/ui'
import Marca from '../../components/Marca'

const ITENS = [
  { para: '/painel', rotulo: 'Início', ico: '🏠', fim: true },
  { para: '/painel/agenda', rotulo: 'Agenda', ico: '📅' },
  { para: '/painel/visitas', rotulo: 'Visitas', ico: '📋', contador: true },
  { para: '/painel/obras', rotulo: 'Obras', ico: '🏗️' },
  { para: '/painel/clientes', rotulo: 'Clientes', ico: '👥' },
  { para: '/painel/config', rotulo: 'Ajustes', ico: '⚙️' },
]

export default function AdminLayout() {
  const { usuario, carregando, sair } = useAuth()
  const local = useLocation()
  const [pendentes, setPendentes] = useState(0)

  // Atualiza o contador de visitas pendentes ao trocar de página e a cada minuto
  useEffect(() => {
    if (!usuario) return
    const buscar = () => api('/admin/visitas', { query: { status: 'solicitada', por_pagina: 1 } }).then((r) => setPendentes(r.total)).catch(() => {})
    buscar()
    const t = setInterval(buscar, 60000)
    return () => clearInterval(t)
  }, [usuario, local.pathname])

  if (carregando) return <div className="area"><Carregando /></div>
  if (!usuario) return <Navigate to="/painel/login" replace />

  return (
    <div className="painel">
      <nav className="menu-lateral" aria-label="Menu do painel">
        <Marca para="/painel" subtitulo="Painel do prestador" />
        {ITENS.map((i) => (
          <NavLink key={i.para} to={i.para} end={i.fim} className="item">
            <span className="ico" aria-hidden="true">{i.ico}</span>{i.rotulo}
            {i.contador && pendentes > 0 && <span className="contador" aria-label={`${pendentes} pendentes`}>{pendentes}</span>}
          </NavLink>
        ))}
        <div className="rodape-menu">
          {usuario.nome}<br />
          <button onClick={sair}>Sair</button> · <a href="/" style={{ color: '#fff' }} target="_blank" rel="noreferrer">Ver site</a>
        </div>
      </nav>

      <main className="area">
        <div className="topo-celular">
          <Marca para="/painel" subtitulo="Painel" />
          <button onClick={sair}>Sair</button>
        </div>
        <Outlet />
      </main>

      <nav className="menu-inferior" aria-label="Menu do painel">
        {ITENS.map((i) => (
          <NavLink key={i.para} to={i.para} end={i.fim}>
            <span className="ico" aria-hidden="true">{i.ico}</span>{i.rotulo}
            {i.contador && pendentes > 0 && <span className="contador">{pendentes}</span>}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
