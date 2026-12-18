import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Bike, ChevronRight, Flame, House, LayoutDashboard, MapPin, Menu, Receipt, ShieldCheck, ShoppingBag, Store, UserRound, X } from 'lucide-react'
import { useCart } from '../lib/cart'
import { useDB, usePedidosCliente } from '../lib/db'
import { ACTIVOS, ESTADOS, pesos, whatsapp } from '../lib/constants'
import { leerMisPedidos } from '../pages/cliente/MisPedidos'
import { useArrastre } from '../lib/arrastre'
import { ICONO_ESTADO } from './ui'
import SelectorDireccion from './SelectorDireccion'

export const esRutaPanel = (p) => p.startsWith('/comercio') || p.startsWith('/admin')

// Pedido en curso del cliente (para mostrarlo en la barra). Se consulta cada 30 s.
export function usePedidoActivo(habilitado) {
  const ids = habilitado ? leerMisPedidos().slice(0, 5) : []
  const { pedidos } = usePedidosCliente(ids, 30000)
  if (!habilitado) return null
  return pedidos.find((p) => ACTIVOS.includes(p.estado)) || null
}

function useConScroll() {
  const [scroll, setScroll] = useState(false)
  useEffect(() => {
    const alMover = () => setScroll(window.scrollY)
    alMover()
    window.addEventListener('scroll', alMover, { passive: true })
    return () => window.removeEventListener('scroll', alMover)
  }, [])
  return scroll
}

function useTotalCarrito() {
  const { cart } = useCart()
  const db = useDB()
  return Object.entries(cart.items).reduce((s, [pid, n]) => s + (db.productos.find((p) => p.id === pid)?.precio || 0) * n, 0)
}

export default function Header({ pedidoActivo }) {
  const { cantidad } = useCart()
  const { arrastrando } = useArrastre()
  const total = useTotalCarrito()
  const { pathname } = useLocation()
  const db = useDB()
  const scroll = useConScroll()
  const panel = esRutaPanel(pathname)
  // En el inicio el logo grande vive en la portada; el de la barra aparece al bajar.
  const logoEnBarra = pathname !== '/' || scroll > 140
  // Arriba del inicio la barra se funde con la portada amarilla.
  const enPortada = pathname === '/' && !logoEnBarra

  const [menu, setMenu] = useState(false)

  return (
    <header
      className={`sticky top-0 z-30 border-b backdrop-blur-md transition-[box-shadow,border-color,background-color] duration-300 ${
        enPortada ? 'border-transparent bg-trae-amarillo' : 'bg-white/90'
      } ${scroll > 8 ? 'border-linea shadow-[0_6px_20px_-12px_rgb(27_42_122/0.25)]' : 'border-transparent'}`}
    >
      {/* Alto fijo: al bajar solo gana sombra (si cambiara de alto, el contenido brincaría) */}
      <div className={`mx-auto flex h-16 items-center gap-2 px-4 ${panel ? 'max-w-[90rem]' : 'max-w-5xl'}`}>
        {/* Celular, arriba del inicio: la dirección de entrega ocupa el lugar del logo */}
        {enPortada && (
          <div className="min-w-0 flex-1 md:hidden">
            <SelectorDireccion ciudad={db.config.ciudad} variante="portada" />
          </div>
        )}
        <Link
          to="/"
          className={`shrink-0 transition duration-300 active:scale-95 ${logoEnBarra ? 'opacity-100' : 'pointer-events-none -translate-y-1 opacity-0'} ${enPortada ? 'max-md:hidden' : ''}`}
          aria-label="TRÁE, ir al inicio"
          tabIndex={logoEnBarra ? 0 : -1}
        >
          <img src={`${import.meta.env.BASE_URL}logo-marca.svg`} alt="TRÁE" className="h-9 w-auto sm:h-10" />
        </Link>

        <div className="ml-auto flex items-center gap-2">
          {!panel && (
            <div className="hidden md:block"><SelectorDireccion ciudad={db.config.ciudad} /></div>
          )}
          {!panel && (
            <Link to="/carrito" data-destino-carrito className={`btn-verde hidden py-2 transition md:inline-flex ${arrastrando ? 'scale-110 ring-4 ring-trae-amarillo' : ''}`}>
              <ShoppingBag className="size-4" />
              {cantidad > 0 ? (
                <>
                  {pesos(total)}
                  <span className="grid min-w-5 place-items-center rounded-full bg-white px-1 text-xs font-black text-trae-verde-oscuro">{cantidad}</span>
                </>
              ) : (
                'Carrito'
              )}
            </Link>
          )}
          <button
            onClick={() => setMenu(true)}
            className="relative grid size-11 place-items-center text-trae-azul transition hover:opacity-70 active:scale-90"
            aria-label="Abrir menú"
            aria-expanded={menu}
          >
            <Menu className="size-7" strokeWidth={2.6} />
            {pedidoActivo && <span className={`absolute right-1 top-1.5 size-2.5 rounded-full bg-trae-verde ring-2 ${enPortada ? 'ring-trae-amarillo' : 'ring-white'}`} />}
          </button>
        </div>
      </div>

      {/* Arriba: franja completa. Al bajar: una burbuja flotante que no tapa el contenido. */}
      {!panel && pedidoActivo && !pathname.startsWith('/pedido/') && (scroll > 160 || pathname === '/' ? <BurbujaPedido pedido={pedidoActivo} /> : <FranjaPedido pedido={pedidoActivo} />)}
      <MenuLateral abierto={menu} onCerrar={() => setMenu(false)} pedidoActivo={pedidoActivo} />
    </header>
  )
}

// Menú contraíble: todo lo de navegar, en un panel lateral.
function MenuLateral({ abierto, onCerrar, pedidoActivo }) {
  const db = useDB()
  const { cantidad } = useCart()
  const { pathname } = useLocation()

  // Se cierra al cambiar de página y con la tecla Esc; bloquea el scroll de fondo.
  useEffect(() => {
    onCerrar()
  }, [pathname]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!abierto) return
    const esc = (e) => e.key === 'Escape' && onCerrar()
    document.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', esc)
      document.body.style.overflow = ''
    }
  }, [abierto, onCerrar])

  const item = ({ isActive }) =>
    `flex items-center gap-3 rounded-2xl px-3 py-3 font-extrabold transition ${isActive ? 'bg-trae-amarillo text-trae-azul' : 'hover:bg-fondo'}`
  const esStaff = Boolean(db.sesion)

  return createPortal(
    <div className={`fixed inset-0 z-50 ${abierto ? '' : 'pointer-events-none'}`} aria-hidden={!abierto}>
      <div onClick={onCerrar} className={`absolute inset-0 bg-trae-azul/40 backdrop-blur-[2px] transition-opacity duration-300 ${abierto ? 'opacity-100' : 'opacity-0'}`} />
      <nav
        role="dialog"
        aria-modal="true"
        aria-label="Menú"
        className={`absolute inset-y-0 right-0 flex w-[min(21rem,86vw)] flex-col bg-white shadow-elevada transition-transform duration-300 ease-out ${abierto ? 'translate-x-0' : 'translate-x-full'}`}
      >
        <div className="flex items-center justify-between bg-trae-amarillo px-4 py-3">
          <img src={`${import.meta.env.BASE_URL}logo-marca.svg`} alt="TRÁE" className="h-9 w-auto" />
          <button onClick={onCerrar} className="grid size-10 place-items-center text-trae-azul transition hover:opacity-70 active:scale-90" aria-label="Cerrar menú"><X className="size-6" strokeWidth={2.6} /></button>
        </div>

        <div className="flex-1 overflow-y-auto p-3">
          <p className="px-3 pb-1 pt-2 text-xs font-extrabold text-suave">Pedir</p>
          <NavLink to="/" end className={item}><House className="size-5" /> Inicio</NavLink>
          <NavLink to="/promos" className={item}><Flame className="size-5" /> Promociones</NavLink>
          <NavLink to="/carrito" className={item}>
            <ShoppingBag className="size-5" /> <span className="flex-1">Carrito</span>
            {cantidad > 0 && <span className="grid min-w-6 place-items-center rounded-full bg-trae-verde-oscuro px-1.5 text-xs font-black text-white">{cantidad}</span>}
          </NavLink>
          <NavLink to="/mis-pedidos" className={item}>
            <Receipt className="size-5" /> <span className="flex-1">Mis pedidos</span>
            {pedidoActivo && <span className="rounded-full bg-trae-verde-claro px-2 py-0.5 text-xs font-black text-trae-verde-oscuro">En curso</span>}
          </NavLink>
          <NavLink to="/perfil" className={item}><UserRound className="size-5" /> Perfil y cupones</NavLink>

          <p className="px-3 pb-1 pt-5 text-xs font-extrabold text-suave">Trabaja con TRÁE</p>
          <NavLink to="/comercio" className={item}><Store className="size-5" /> {esStaff ? 'Panel del negocio' : 'Tengo un negocio'}</NavLink>
          {db.perfil?.rol === 'admin' && <NavLink to="/admin" className={item}><LayoutDashboard className="size-5" /> Administración</NavLink>}
          <a href={whatsapp(db.config.whatsappTrae, 'Hola, quiero trabajar como domiciliario con TRÁE')} target="_blank" rel="noreferrer" className={item({ isActive: false })}>
            <Bike className="size-5" /> Quiero ser domiciliario
          </a>
          <NavLink to="/privacidad" className={item}><ShieldCheck className="size-5" /> Privacidad y términos</NavLink>
        </div>

        <div className="border-t border-linea px-4 py-4 text-center">
          <p className="flex items-center justify-center gap-1.5 text-sm font-extrabold"><MapPin className="size-4 text-trae-verde" /> {db.config.ciudad}</p>
          <p className="text-xs text-suave">Hecho para el comercio local</p>
        </div>
      </nav>
    </div>,
    document.body,
  )
}

function BurbujaPedido({ pedido }) {
  const Icono = ICONO_ESTADO[pedido.estado]
  return createPortal(
    <Link
      to={`/pedido/${pedido.id}`}
      className="fixed left-1/2 z-30 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 animate-subir items-center gap-2.5 rounded-full bg-trae-azul py-2 pl-2 pr-4 text-white shadow-elevada transition hover:bg-[#15215f] bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+5.5rem)] md:bottom-6 md:left-auto md:right-6 md:translate-x-0"
      aria-label={`Tu pedido ${pedido.codigo}: ${ESTADOS[pedido.estado].label}`}
    >
      <span className="relative grid size-8 shrink-0 place-items-center rounded-full bg-white/15">
        <Icono className="size-4" />
        <span className="absolute -right-0.5 -top-0.5 size-2.5 animate-ping rounded-full bg-trae-verde" />
        <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-trae-verde ring-2 ring-trae-azul" />
      </span>
      <span className="truncate text-sm"><b>{pedido.codigo}</b><span className="text-white/75"> · {ESTADOS[pedido.estado].corto}</span></span>
      <ChevronRight className="size-4 shrink-0 text-trae-amarillo" />
    </Link>,
    document.body,
  )
}

function FranjaPedido({ pedido }) {
  const Icono = ICONO_ESTADO[pedido.estado]
  return (
    <Link to={`/pedido/${pedido.id}`} className="block border-t border-linea bg-trae-verde-claro text-trae-verde-oscuro transition hover:brightness-[0.98]">
      <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-2">
        <span className="relative grid size-7 shrink-0 place-items-center rounded-full bg-white">
          <Icono className="size-4" />
          <span className="absolute -right-0.5 -top-0.5 size-2.5 animate-ping rounded-full bg-trae-verde" />
          <span className="absolute -right-0.5 -top-0.5 size-2.5 rounded-full bg-trae-verde" />
        </span>
        <p className="min-w-0 flex-1 truncate text-sm">
          <span className="font-black">Tu pedido {pedido.codigo}</span>
          <span className="font-semibold text-trae-azul/75"> · {ESTADOS[pedido.estado].label}</span>
        </p>
        <span className="flex shrink-0 items-center text-xs font-extrabold">
          Ver <ChevronRight className="size-4" />
        </span>
      </div>
    </Link>
  )
}

// Navegación inferior flotante (solo celular, solo tienda, oculta en el checkout).
export function BottomNav({ pedidoActivo }) {
  const { cantidad } = useCart()
  const { arrastrando, sobreDestino } = useArrastre()
  const { pathname } = useLocation()
  if (esRutaPanel(pathname) || pathname === '/carrito') return null

  return (
    <nav
      className="fixed inset-x-3 z-30 md:hidden"
      style={{ bottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      aria-label="Navegación principal"
    >
      <div className="mx-auto flex max-w-md items-end justify-around rounded-4xl bg-white/95 px-1.5 pt-1.5 min-[380px]:px-3 shadow-elevada ring-1 ring-black/5 backdrop-blur">
        <Item to="/" end icono={House} label="Inicio" />
        <Item to="/promos" icono={Flame} label="Promos" />

        <NavLink to="/carrito" data-destino-carrito className="-mt-7 flex flex-col items-center pb-2" aria-label={`Carrito, ${cantidad} productos`}>
          {({ isActive }) => (
            <>
              <span
                className={`relative grid size-14 place-items-center rounded-full text-white ring-4 transition duration-200 active:scale-90 ${
                  arrastrando ? (sobreDestino ? 'scale-[1.35] ring-trae-amarillo' : 'scale-125 animate-pulse ring-trae-amarillo') : 'ring-fondo'
                } ${
                  isActive ? 'bg-trae-verde-oscuro' : 'bg-trae-verde'
                } shadow-[0_8px_18px_-6px_rgb(27_165_72/0.7)]`}
              >
                <ShoppingBag key={cantidad} className={`size-6 ${cantidad ? 'animate-pop' : ''}`} strokeWidth={2.3} />
                {cantidad > 0 && (
                  <span key={cantidad} className="absolute -right-1 -top-1 grid min-w-6 animate-subir place-items-center rounded-full bg-trae-amarillo px-1 text-xs font-black text-trae-azul ring-2 ring-white">
                    {cantidad}
                  </span>
                )}
              </span>
              <span className="mt-1 text-mini font-extrabold text-trae-verde-oscuro">Carrito</span>
            </>
          )}
        </NavLink>

        <Item to="/mis-pedidos" icono={Receipt} label="Pedidos" punto={Boolean(pedidoActivo)} />
        <Item to="/perfil" icono={UserRound} label="Perfil" />
      </div>
    </nav>
  )
}

function Item({ to, end, icono: Icono, label, punto }) {
  return (
    <NavLink to={to} end={end} className="flex flex-col items-center gap-0.5 pb-2 pt-1">
      {({ isActive }) => (
        <>
          <span className={`relative rounded-full px-3 py-1 transition-colors duration-200 min-[380px]:px-4 ${isActive ? 'bg-trae-amarillo text-trae-azul' : 'text-suave'}`}>
            <Icono className="size-[22px]" strokeWidth={isActive ? 2.6 : 2.1} />
            {punto && <span className="absolute right-2.5 top-0.5 size-2.5 rounded-full bg-trae-verde ring-2 ring-white" />}
          </span>
          <span className={`text-mini ${isActive ? 'font-black text-trae-azul' : 'font-bold text-suave'}`}>{label}</span>
        </>
      )}
    </NavLink>
  )
}
