// Piezas visuales de productos, promociones y cupones.
import { Link } from 'react-router-dom'
import { ChevronRight, Copy, Flame, Plus, Scissors, Store, Bike } from 'lucide-react'
import { beneficioCupon, descuentoPct, emojiProducto, enPromo, fechaCorta, pesos } from '../lib/constants'
import { tonoDe } from './ui'
import { urlFoto } from '../lib/fotos'
import Carrusel from './Carrusel'

// ---------- Producto ----------

// Miniatura del producto: foto (cuando exista) o emoji sobre color.
export function FotoProducto({ producto, comercio, className = 'size-24 text-5xl' }) {
  return (
    <div className={`relative grid shrink-0 place-items-center overflow-hidden rounded-2xl ${tonoDe(producto.id)} ${className}`}>
      {producto.foto ? (
        <img src={urlFoto(producto.foto)} alt="" className="size-full object-cover" loading="lazy" decoding="async" draggable={false} />
      ) : (
        <>
          <span className="pointer-events-none absolute -bottom-3 -right-3 size-16 rounded-full bg-white/40" />
          <span className="pointer-events-none absolute -left-2 -top-2 size-8 rounded-full bg-white/30" />
          <span className="relative drop-shadow-sm">{emojiProducto(producto.nombre, comercio?.emoji)}</span>
        </>
      )}
    </div>
  )
}

export function EtiquetaDescuento({ producto, className = '' }) {
  const pct = descuentoPct(producto)
  if (!pct) return null
  return (
    <span className={`inline-flex items-center gap-0.5 rounded-full bg-red-600 px-2 py-0.5 text-mini font-black text-white ${className}`}>
      <Flame className="size-3" /> -{pct}%
    </span>
  )
}

export function Precio({ producto, className = '' }) {
  return (
    <span className={`flex flex-wrap items-baseline gap-x-1.5 ${className}`}>
      <span className={`font-black ${enPromo(producto) ? 'text-red-600' : 'text-trae-verde-oscuro'}`}>{pesos(producto.precio)}</span>
      {enPromo(producto) && <span className="text-xs font-bold text-suave line-through">{pesos(producto.precioAntes)}</span>}
    </span>
  )
}

// Tarjeta pequeña de producto (filas horizontales del inicio y de Promos).
export function ProductoMini({ producto, comercio }) {
  return (
    <Link to={`/c/${comercio.id}?p=${producto.id}`} className="card group flex w-40 shrink-0 flex-col overflow-hidden p-2 transition hover:shadow-elevada">
      <div className="relative">
        <FotoProducto producto={producto} comercio={comercio} className="h-28 w-full text-6xl" />
        <EtiquetaDescuento producto={producto} className="absolute left-1.5 top-1.5" />
        <span className="absolute bottom-1.5 right-1.5 grid size-8 place-items-center rounded-full bg-trae-amarillo text-trae-azul shadow-suave transition group-hover:scale-110">
          <Plus className="size-4" strokeWidth={3} />
        </span>
      </div>
      <div className="flex flex-1 flex-col px-1 pb-1 pt-2">
        <p className="line-clamp-2 text-sm font-extrabold leading-tight">{producto.nombre}</p>
        <p className="mt-0.5 truncate text-mini font-semibold text-suave">{comercio.emoji} {comercio.nombre}</p>
        <Precio producto={producto} className="mt-auto pt-1 text-sm" />
      </div>
    </Link>
  )
}

// ---------- Banners de promoción ----------

const COLORES = {
  verde: 'from-trae-verde to-trae-verde-oscuro text-white',
  amarillo: 'from-trae-amarillo to-[#ffb300] text-trae-azul',
  azul: 'from-trae-azul to-[#3446b0] text-white',
  rojo: 'from-[#f04438] to-[#c4231a] text-white',
  morado: 'from-[#7c3aed] to-[#5323b8] text-white',
}
export const COLORES_PROMO = Object.keys(COLORES)

export function PromoBanner({ promo, comercio, className = '' }) {
  const contenido = (
    <div className={`relative flex h-full min-h-36 overflow-hidden rounded-3xl bg-gradient-to-br p-5 shadow-suave ${COLORES[promo.color] || COLORES.verde} ${className}`}>
      {/* Decoración */}
      <span className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-white/10" />
      <span className="pointer-events-none absolute -bottom-12 right-16 size-28 rounded-full bg-white/10" />
      {comercio ? <span className="pointer-events-none absolute bottom-3 right-4 rotate-12 text-6xl opacity-90 drop-shadow">{comercio.emoji}</span> : <Bike className="pointer-events-none absolute bottom-4 right-5 size-16 opacity-25" strokeWidth={1.8} />}

      <div className="relative flex max-w-[72%] flex-col">
        <p className="mb-1 flex items-center gap-1 text-mini font-extrabold opacity-80">
          {comercio ? <><Store className="size-3" /> {comercio.nombre}</> : 'Promo TRÁE'}
        </p>
        {promo.etiqueta && <p className="text-3xl font-black leading-none tracking-tight">{promo.etiqueta}</p>}
        <p className="mt-1 text-lg font-black leading-tight">{promo.titulo}</p>
        {promo.descripcion && <p className="mt-0.5 line-clamp-2 text-sm font-semibold opacity-85">{promo.descripcion}</p>}
        {promo.hasta && <p className="mt-2 text-mini font-bold opacity-75">Hasta el {fechaCorta(promo.hasta)}</p>}
      </div>
    </div>
  )
  return comercio ? <Link to={`/c/${comercio.id}`} className="block h-full transition active:scale-[0.98]">{contenido}</Link> : contenido
}

export function PromoCarrusel({ promos, comercios }) {
  if (!promos.length) return null
  return (
    <Carrusel className="-mx-4 snap-x snap-mandatory scroll-px-4 gap-3 px-4 pb-2 pt-1">
      {promos.map((p) => (
        <div key={p.id} className="w-[85%] shrink-0 snap-start sm:w-[48%] lg:w-[32%]">
          <PromoBanner promo={p} comercio={comercios.find((c) => c.id === p.comercioId)} />
        </div>
      ))}
    </Carrusel>
  )
}

// ---------- Cupones ----------

export function CuponTicket({ cupon, comercio, accion, compacto, apagado }) {
  return (
    <div className={`relative flex overflow-hidden rounded-3xl bg-white shadow-suave ${apagado ? 'opacity-60' : ''}`}>
      {/* Talón */}
      <div className={`relative flex shrink-0 flex-col items-center justify-center bg-trae-amarillo px-4 text-trae-azul ${compacto ? 'w-20' : 'w-24'}`}>
        <span className="text-2xl font-black leading-none">
          {cupon.tipo === 'porcentaje' ? `${cupon.valor}%` : cupon.tipo === 'valor' ? `$${Math.round(cupon.valor / 1000)}k` : <Bike className="inline size-7" />}
        </span>
        <span className="mt-1 text-mini font-extrabold">{cupon.tipo === 'domicilio' ? 'Envío gratis' : 'Dcto.'}</span>
      </div>
      {/* Muescas del ticket */}
      <span className={`absolute -top-2.5 size-5 rounded-full bg-fondo ${compacto ? 'left-[4.4rem]' : 'left-[5.4rem]'}`} />
      <span className={`absolute -bottom-2.5 size-5 rounded-full bg-fondo ${compacto ? 'left-[4.4rem]' : 'left-[5.4rem]'}`} />

      <div className="flex min-w-0 flex-1 items-center gap-3 border-l-2 border-dashed border-trae-amarillo/60 p-4">
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1.5 font-mono text-sm font-black tracking-wider">
            <Scissors className="size-3.5 text-suave" /> {cupon.codigo}
          </p>
          <p className="truncate text-sm font-extrabold">{beneficioCupon(cupon)}</p>
          {!compacto && (
            <p className="mt-0.5 text-xs text-suave">
              {[
                comercio ? `Solo en ${comercio.nombre}` : 'En todos los negocios',
                cupon.minimo > 0 && `compra mín. ${pesos(cupon.minimo)}`,
                cupon.hasta && `vence ${fechaCorta(cupon.hasta)}`,
              ].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
        {accion}
      </div>
    </div>
  )
}

export function BotonCopiar({ texto }) {
  const copiar = async () => {
    try {
      await navigator.clipboard.writeText(texto)
    } catch {}
  }
  return (
    <button onClick={copiar} className="btn-icono text-suave hover:bg-fondo" aria-label={`Copiar ${texto}`}>
      <Copy className="size-4" />
    </button>
  )
}

export function VerTodo({ to, children = 'Ver todo' }) {
  return (
    <Link to={to} className="flex items-center text-sm font-extrabold text-trae-verde-oscuro">
      {children} <ChevronRight className="size-4" />
    </Link>
  )
}
