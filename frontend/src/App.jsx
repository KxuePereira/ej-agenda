import { Routes, Route, Navigate } from 'react-router-dom'
import Home from './pages/public/Home'
import Agendar from './pages/public/Agendar'
import Login from './pages/admin/Login'
import AdminLayout from './pages/admin/AdminLayout'
import Inicio from './pages/admin/Inicio'
import Agenda from './pages/admin/Agenda'
import Visitas from './pages/admin/Visitas'
import Obras from './pages/admin/Obras'
import Clientes from './pages/admin/Clientes'
import Config from './pages/admin/Config'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/agendar" element={<Agendar />} />
      <Route path="/painel/login" element={<Login />} />
      <Route path="/painel" element={<AdminLayout />}>
        <Route index element={<Inicio />} />
        <Route path="agenda" element={<Agenda />} />
        <Route path="visitas" element={<Visitas />} />
        <Route path="obras" element={<Obras />} />
        <Route path="clientes" element={<Clientes />} />
        <Route path="config" element={<Config />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
