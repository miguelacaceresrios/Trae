import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { WifiOff } from 'lucide-react'
import Header, { BottomNav, esRutaPanel, usePedidoActivo } from './components/Header'
import { Avisos } from './components/ui'
import { CargandoTrae, ChiguiroTrae } from './components/ilustraciones'
import Home from './pages/cliente/Home'
import Comercio from './pages/cliente/Comercio'
import Carrito from './pages/cliente/Carrito'
import Pedido from './pages/cliente/Pedido'
import MisPedidos from './pages/cliente/MisPedidos'
import Promos from './pages/cliente/Promos'
import Perfil from './pages/cliente/Perfil'
import Privacidad from './pages/cliente/Privacidad'
import ErrorBoundary from './components/ErrorBoundary'
import { FantasmaArrastre } from './components/arrastre'
import PanelComercio from './pages/comercio/PanelComercio'
import Admin from './pages/admin/Admin'
import { configurado } from './lib/supabase'
import { DEMO, MODO, refrescar, useDB } from './lib/db'

export default function App() {
  const { pathname } = useLocation()
  const pedidoActivo = usePedidoActivo(!esRutaPanel(pathname))
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <div className="min-h-dvh overflow-x-clip">
      {DEMO && (
        <p className="bg-trae-azul px-4 py-1 text-center text-xs font-bold text-white">
          Vista previa con datos de ejemplo · los cambios no se guardan
        </p>
      )}
      <Header pedidoActivo={pedidoActivo} />
      <main className={`mx-auto px-4 pb-32 pt-4 md:pb-16 ${esRutaPanel(pathname) ? 'max-w-[90rem]' : 'max-w-5xl'}`}>
        <ErrorBoundary clave={pathname}>
          <Contenido />
        </ErrorBoundary>
      </main>
      <BottomNav pedidoActivo={pedidoActivo} />
      <Avisos />
      <FantasmaArrastre />
    </div>
  )
}

function Contenido() {
  const db = useDB()

  if (MODO === 'supabase' && !configurado) {
    return (
      <div className="card mx-auto mt-6 max-w-md p-6">
        <h1 className="mb-2 text-lg font-black">Falta conectar Supabase</h1>
        <p className="text-sm text-suave">
          Crea el archivo <code>.env.local</code> con <code>VITE_SUPABASE_URL</code> y <code>VITE_SUPABASE_KEY</code> y reinicia el
          servidor. Ver README.
        </p>
      </div>
    )
  }
  if (!db.listo) return <CargandoTrae />
  if (db.error) {
    return (
      <div className="card mx-auto mt-6 flex max-w-md flex-col items-center p-6 text-center">
        <span className="mb-3 grid size-16 place-items-center rounded-full bg-red-50 text-red-600">
          <WifiOff className="size-8" />
        </span>
        <h1 className="text-lg font-black">No pudimos cargar TRÁE</h1>
        <p className="mt-1 text-sm text-suave">Revisa tu conexión a internet e intenta de nuevo.</p>
        <p className="mt-3 w-full rounded-xl bg-fondo p-2 text-xs text-suave">{db.error}</p>
        <button className="btn-verde mt-4" onClick={refrescar}>Reintentar</button>
      </div>
    )
  }

  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/c/:id" element={<Comercio />} />
      <Route path="/carrito" element={<Carrito />} />
      <Route path="/pedido/:id" element={<Pedido />} />
      <Route path="/mis-pedidos" element={<MisPedidos />} />
      <Route path="/promos" element={<Promos />} />
      <Route path="/perfil" element={<Perfil />} />
      <Route path="/privacidad" element={<Privacidad />} />
      <Route path="/comercio" element={<PanelComercio />} />
      <Route path="/admin" element={<Admin />} />
      <Route
        path="*"
        element={
          <div className="flex flex-col items-center py-16 text-center">
            <ChiguiroTrae className="w-48" />
            <h1 className="mt-3 text-3xl">¡Uy, nos perdimos en la sabana!</h1>
            <p className="mt-1 text-suave">Esta página no existe, pero la tienda sí.</p>
            <a href="#/" className="btn-verde mt-5">Volver al inicio</a>
          </div>
        }
      />
    </Routes>
  )
}
