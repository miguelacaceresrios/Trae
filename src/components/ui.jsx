import { urlFoto } from '../lib/fotos'
import {
  Bell, Bike, ChefHat, CircleAlert, CircleCheck, Clock, Croissant, MapPin, Minus, PackageCheck, PartyPopper, Phone, Pill, Plus,
  Sandwich, ShoppingBasket, Store, UtensilsCrossed, X, StickyNote } from 'lucide-react'
import { ESTADOS, FLUJO, enlaceMapa, hora, pesos } from '../lib/constants'
import { useAvisos } from '../lib/avisos'

// ---------- Íconos por categoría y estado ----------

export function IconoCategoria({ nombre, ...props }) {
  const n = (nombre || '').toLowerCase()
  const Icono = n.includes('restaur') ? UtensilsCrossed
    : n.includes('pan') ? Croissant
    : n.includes('rápid') || n.includes('rapid') ? Sandwich
    : n.includes('merc') || n.includes('tienda') ? ShoppingBasket
    : n.includes('drog') || n.includes('farm') ? Pill
    : Store
  return <Icono {...props} />
}

export const ICONO_ESTADO = {
  realizado: Clock, aceptado: CircleCheck, preparando: ChefHat, listo: PackageCheck, asignado: Bike,
  recogido: Bike, en_camino: Bike, entregado: PartyPopper, cancelado: X,
}

// Fondo suave y estable por comercio (hasta que tengan foto).
const TONOS = ['bg-trae-amarillo-claro', 'bg-trae-verde-claro', 'bg-trae-azul-claro', 'bg-[#fdeee6]', 'bg-[#f1eafc]']
const indiceTono = (id) => [...String(id)].reduce((s, ch) => s + ch.charCodeAt(0), 0) % TONOS.length
export const tonoDe = (id) => TONOS[indiceTono(id)]
const ACENTOS = ['#E9BF00', '#1BA548', '#1B2A7A', '#F08A5D', '#8B6CD6']

// Detalles de fondo para portadas de negocio: círculos, puntos y las líneas de velocidad del logo.
export function DetalleFondo({ id, className = '' }) {
  const c = ACENTOS[indiceTono(id)]
  const pid = `puntos-${String(id).replace(/[^\w-]/g, '')}`
  return (
    <svg aria-hidden className={`pointer-events-none absolute inset-0 h-full w-full ${className}`} preserveAspectRatio="xMaxYMid slice" viewBox="0 0 400 200">
      <defs>
        <pattern id={pid} width="14" height="14" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.6" fill={c} fillOpacity=".22" />
        </pattern>
      </defs>
      <circle cx="360" cy="20" r="95" fill="#fff" fillOpacity=".45" />
      <circle cx="300" cy="175" r="48" fill="none" stroke={c} strokeOpacity=".18" strokeWidth="10" />
      <rect x="250" y="30" width="112" height="84" fill={`url(#${pid})`} />
      <g stroke={c} strokeOpacity=".3" strokeWidth="9" strokeLinecap="round">
        <path d="M196 70 h74" /><path d="M214 92 h96" /><path d="M196 114 h58" />
      </g>
    </svg>
  )
}

// Fondo del banner de un negocio: su foto si la tiene; si no, el patrón de marca.
// arriba: la foto ocupa la parte alta y se funde hacia abajo (para banners con texto debajo).
export function FondoNegocio({ comercio, className = '', arriba = false }) {
  if (!comercio.foto) return <DetalleFondo id={comercio.id} className={className} />
  return (
    <img
      src={urlFoto(comercio.foto)}
      alt=""
      loading="lazy"
      decoding="async"
      className={`pointer-events-none absolute object-cover ${arriba ? 'left-1/2 top-0 h-36 w-screen max-w-none -translate-x-1/2 sm:h-32 [mask-image:linear-gradient(to_bottom,black_45%,transparent)]' : 'inset-0 size-full'} ${className}`}
    />
  )
}

export function Avatar({ comercio, tam = 'md' }) {
  const t = { sm: 'size-11 text-2xl rounded-2xl', md: 'size-16 text-4xl rounded-2xl', lg: 'size-20 text-5xl rounded-3xl' }[tam]
  return <span className={`grid shrink-0 place-items-center ${t} ${tonoDe(comercio.id || comercio.nombre)}`}>{comercio.emoji}</span>
}

// ---------- Básicos ----------

export function EstadoBadge({ estado }) {
  const e = ESTADOS[estado]
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-extrabold ${e.clase}`}>{e.corto}</span>
}

export function Tabs({ tabs, actual, onChange }) {
  return (
    <div className="sin-scroll mb-4 flex gap-1 overflow-x-auto rounded-2xl bg-white p-1 shadow-suave">
      {tabs.map(([id, label]) => (
        <button
          key={id}
          onClick={() => onChange(id)}
          className={`whitespace-nowrap rounded-xl px-3.5 py-2 text-sm font-bold transition ${
            actual === id ? 'bg-trae-azul text-white' : 'text-suave hover:bg-fondo'
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  )
}

export function Vacio({ icono: Icono = Store, ilustracion, titulo, children, accion }) {
  return (
    <div className="card flex flex-col items-center px-6 py-10 text-center">
      {ilustracion ? (
        <div className="mb-2 w-32 animate-flotar">{ilustracion}</div>
      ) : (
        <span className="mb-3 grid size-16 place-items-center rounded-full bg-trae-amarillo-claro text-trae-azul">
          <Icono className="size-8" strokeWidth={1.8} />
        </span>
      )}
      {titulo && <p className="font-display text-xl font-extrabold">{titulo}</p>}
      {children && <p className="mt-1 max-w-xs text-sm text-suave">{children}</p>}
      {accion && <div className="mt-4">{accion}</div>}
    </div>
  )
}

export function Linea({ etiqueta, valor, fuerte }) {
  return (
    <div className={`flex justify-between ${fuerte ? 'text-lg font-black' : 'text-sm'}`}>
      <span className={fuerte ? '' : 'text-suave'}>{etiqueta}</span>
      <span className={fuerte ? '' : 'font-semibold'}>{valor}</span>
    </div>
  )
}

export function Cantidad({ valor, onMenos, onMas, tam = 'md' }) {
  const b = tam === 'sm' ? 'size-8' : 'size-9'
  return (
    <div className="flex items-center gap-1 rounded-full bg-trae-verde-claro p-1">
      <button type="button" className={`btn-icono ${b} bg-white text-trae-verde shadow-sm`} onClick={onMenos} aria-label="Quitar uno">
        <Minus className="size-4" strokeWidth={3} />
      </button>
      <span className="w-6 text-center font-black text-trae-verde-oscuro" aria-live="polite">{valor}</span>
      <button type="button" className={`btn-icono ${b} bg-trae-verde text-white`} onClick={onMas} aria-label="Agregar uno">
        <Plus className="size-4" strokeWidth={3} />
      </button>
    </div>
  )
}

export function Interruptor({ activo, onChange, etiqueta, tono = 'bg-trae-verde' }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={activo}
      aria-label={etiqueta}
      onClick={() => onChange(!activo)}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${activo ? tono : 'bg-slate-300'}`}
    >
      <span className={`absolute top-1 size-5 rounded-full bg-white shadow transition-all ${activo ? 'left-6' : 'left-1'}`} />
    </button>
  )
}

export function Esqueleto({ className = '' }) {
  return <div className={`esqueleto ${className}`} />
}

export function EsqueletoInicio() {
  return (
    <div aria-label="Cargando" className="space-y-4">
      <Esqueleto className="h-40 rounded-3xl" />
      <div className="flex gap-2">{[1, 2, 3, 4].map((k) => <Esqueleto key={k} className="h-10 w-28 rounded-full" />)}</div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[1, 2, 3, 4, 5, 6].map((k) => <Esqueleto key={k} className="h-28 rounded-3xl" />)}
      </div>
    </div>
  )
}

// ---------- Avisos y confirmaciones ----------

export function Avisos() {
  const { toasts, confirmacion: c } = useAvisos()
  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 top-3 z-50 flex flex-col items-center gap-2 px-4">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto flex max-w-md animate-subir items-center gap-2 rounded-2xl px-4 py-3 text-sm font-bold shadow-elevada ${
              t.tipo === 'error' ? 'bg-red-600 text-white' : t.tipo === 'nuevo' ? 'bg-trae-amarillo text-trae-azul ring-2 ring-trae-azul' : 'bg-trae-azul text-white'
            }`}
          >
            {t.tipo === 'error' ? <CircleAlert className="size-5 shrink-0" />
              : t.tipo === 'nuevo' ? <Bell className="size-5 shrink-0 animate-bounce" />
              : <CircleCheck className="size-5 shrink-0 text-trae-amarillo" />}
            {t.mensaje}
          </div>
        ))}
      </div>

      {c && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-trae-azul/40 p-4 backdrop-blur-[2px] sm:items-center" onClick={() => c.responder(false)}>
          <div role="alertdialog" aria-modal="true" className="card w-full max-w-sm animate-subir p-5" onClick={(e) => e.stopPropagation()}>
            <p className="text-lg font-black">{c.titulo}</p>
            {c.detalle && <p className="mt-1 text-sm text-suave">{c.detalle}</p>}
            <div className="mt-5 grid grid-cols-2 gap-2">
              <button className="btn-borde" onClick={() => c.responder(false)} autoFocus>{c.cancelar}</button>
              <button className={c.peligro ? 'btn bg-red-600 text-white hover:bg-red-700' : 'btn-verde'} onClick={() => c.responder(true)}>
                {c.aceptar}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

// ---------- Seguimiento del pedido ----------

const ETAPAS = ['Confirmado', 'Preparando', 'En camino', 'Entregado']
export const etapaDe = (estado) =>
  ({ realizado: 0, aceptado: 1, preparando: 1, listo: 1, asignado: 2, recogido: 2, en_camino: 2, entregado: 4 })[estado] ?? 0

// Franja a todo el ancho de la pantalla (rompe el contenedor central).
export function Franja({ className = '', children }) {
  return (
    <section className={`relative left-1/2 -mt-4 mb-5 w-screen -translate-x-1/2 ${className}`}>
      <div className="relative mx-auto max-w-5xl px-4">{children}</div>
    </section>
  )
}

export function Progreso({ estado }) {
  const etapa = etapaDe(estado)
  return (
    <div>
      <div className="flex gap-1.5">
        {ETAPAS.map((e, i) => (
          <div key={e} className="h-2 flex-1 overflow-hidden rounded-full bg-black/10">
            <div
              className={`h-full rounded-full bg-trae-verde transition-all duration-700 ${i === etapa ? 'animate-brillo' : ''}`}
              style={{ width: i < etapa ? '100%' : i === etapa ? '50%' : '0%' }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex text-mini font-bold text-suave">
        {ETAPAS.map((e, i) => <span key={e} className={`flex-1 ${i < etapa ? 'text-trae-verde-oscuro' : ''}`}>{e}</span>)}
      </div>
    </div>
  )
}

export function Timeline({ pedido }) {
  const actual = FLUJO.indexOf(pedido.estado)
  const cuando = (estado) => pedido.historial.find((h) => h.estado === estado)?.at
  return (
    <ol>
      {FLUJO.map((estado, i) => {
        const hecho = i <= actual
        return (
          <li key={estado} className="flex gap-3">
            <div className="flex flex-col items-center">
              <span className={`mt-1 size-3 rounded-full ${hecho ? 'bg-trae-verde' : 'bg-linea'} ${i === actual ? 'ring-4 ring-trae-verde/20' : ''}`} />
              {i < FLUJO.length - 1 && <span className={`w-0.5 flex-1 ${i < actual ? 'bg-trae-verde' : 'bg-linea'}`} />}
            </div>
            <div className="flex flex-1 justify-between pb-3 text-sm">
              <span className={i === actual ? 'font-extrabold' : hecho ? 'font-semibold' : 'text-suave/60'}>{ESTADOS[estado].label}</span>
              {cuando(estado) && <span className="text-xs text-suave">{hora(cuando(estado)).split(', ').pop()}</span>}
            </div>
          </li>
        )
      })}
    </ol>
  )
}

// ---------- Tarjeta de pedido (paneles comercio/admin) ----------

export function PedidoCard({ pedido, comercio, domiciliario, children, mostrarComision }) {
  const nuevo = pedido.estado === 'realizado'
  return (
    <div className={`card animate-entrar p-4 ${nuevo ? 'ring-2 ring-trae-amarillo' : ''}`}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="text-lg font-black">{pedido.codigo}</span>
        <EstadoBadge estado={pedido.estado} />
        <span className="ml-auto flex items-center gap-1 text-xs font-semibold text-suave">
          <Clock className="size-3.5" /> {hora(pedido.creado)}
        </span>
      </div>
      {comercio && (
        <p className="mb-1 flex items-center gap-2 text-sm font-extrabold">
          <Store className="size-4 text-suave" /> {comercio.nombre}
        </p>
      )}
      <p className="flex items-center gap-2 text-sm">
        <Phone className="size-4 text-suave" /> {pedido.cliente.nombre} ·{' '}
        <a className="font-semibold underline decoration-dotted" href={`tel:${pedido.cliente.telefono}`}>{pedido.cliente.telefono}</a>
      </p>
      <p className="flex items-start gap-2 text-sm">
        <MapPin className="mt-0.5 size-4 shrink-0 text-suave" />
        <span>{pedido.direccion}{pedido.referencia ? <span className="text-suave"> · {pedido.referencia}</span> : ''}
          {enlaceMapa(pedido.ubicacion) && (
              <a className="ml-1 inline-flex items-center gap-1 whitespace-nowrap font-bold text-trae-azul underline decoration-dotted" href={enlaceMapa(pedido.ubicacion)} target="_blank" rel="noreferrer">Abrir en el mapa</a>
            )}
        </span>
      </p>
      <ul className="my-3 space-y-1 rounded-2xl bg-fondo p-3 text-sm">
        {pedido.items.map((it) => (
          <li key={it.productoId} className="flex justify-between gap-2">
            <span><b>{it.cantidad}×</b> {it.nombre}</span>
            <span className="font-semibold">{pesos(it.precio * it.cantidad)}</span>
          </li>
        ))}
      </ul>
      {pedido.notas && <p className="mb-3 rounded-2xl bg-trae-amarillo-claro px-3 py-2 text-sm font-semibold"><StickyNote className="mr-1.5 inline size-4 align-[-2px]" />{pedido.notas}</p>}
      <div className="space-y-0.5">
        <Linea etiqueta="Productos" valor={pesos(pedido.subtotal)} />
        <Linea etiqueta="Domicilio" valor={pesos(pedido.domicilio)} />
        {mostrarComision && <Linea etiqueta={`Comisión TRÁE (${pedido.comisionPct}%)`} valor={pesos(pedido.comision)} />}
        <div className="flex justify-between pt-1 font-black">
          <span>Total <span className="text-xs font-semibold text-suave">· {pedido.pago}</span></span>
          <span>{pesos(pedido.total)}</span>
        </div>
      </div>
      {domiciliario && (
        <p className="mt-3 flex items-center gap-2 rounded-2xl bg-trae-verde-claro px-3 py-2 text-sm font-bold text-trae-verde-oscuro">
          <Bike className="size-4" /> {domiciliario.nombre}
        </p>
      )}
      {children && <div className="mt-3 flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}
