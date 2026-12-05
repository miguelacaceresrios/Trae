// Ficha de producto: se abre al tocar un producto en la vitrina del negocio.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Bike, Clock, Minus, Plus, X } from 'lucide-react'
import { descuentoPct, enPromo, pesos, tiempoTexto } from '../lib/constants'
import { EtiquetaDescuento, FotoProducto, Precio } from './promo'
import Carrusel from './Carrusel'

export default function ProductoDetalle({ producto: p, comercio, tarifa, enCarrito, otros, onElegir, onAgregar, onCerrar }) {
  const [cantidad, setCantidad] = useState(Math.max(1, enCarrito))

  useEffect(() => setCantidad(Math.max(1, enCarrito)), [p.id]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onCerrar()
    document.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', esc)
      document.body.style.overflow = ''
    }
  }, [onCerrar])

  const ahorro = enPromo(p) ? (p.precioAntes - p.precio) * cantidad : 0
  const sugeridos = otros.filter((x) => x.id !== p.id).slice(0, 6)

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label={p.nombre}>
      <div className="absolute inset-0 animate-entrar bg-trae-azul/45 backdrop-blur-[2px]" onClick={onCerrar} />
      <article className="relative flex max-h-[92dvh] w-full max-w-lg animate-subir flex-col overflow-hidden rounded-t-[2rem] bg-white shadow-elevada sm:rounded-[2rem]">
        {/* Asa para cerrar (celular) */}
        <span className="absolute left-1/2 top-2 z-10 h-1.5 w-12 -translate-x-1/2 rounded-full bg-white/80 sm:hidden" />
        <button onClick={onCerrar} className="btn-icono absolute right-3 top-3 z-10 bg-white/90 shadow-suave" aria-label="Cerrar">
          <X className="size-5" />
        </button>

        <div className="overflow-y-auto">
          <div className="relative">
            <FotoProducto key={p.id} producto={p} comercio={comercio} className="h-60 w-full rounded-none text-[7rem] sm:h-64" />
            <EtiquetaDescuento producto={p} className="absolute left-4 top-4 -rotate-3 px-3 py-1 text-sm shadow-suave" />
          </div>

          <div className="space-y-4 p-5">
            <div>
              <p className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wide text-suave">
                {comercio.emoji} {comercio.nombre}
              </p>
              <h2 className="mt-1 text-2xl leading-tight">{p.nombre}</h2>
              {p.descripcion && <p className="mt-1 text-suave">{p.descripcion}</p>}
            </div>

            <div className="flex flex-wrap items-end justify-between gap-2">
              <Precio producto={p} className="text-2xl" />
              {enPromo(p) && (
                <span className="rounded-full bg-red-50 px-3 py-1 text-sm font-extrabold text-red-700">
                  Ahorras {pesos(ahorro)} ({descuentoPct(p)}%)
                </span>
              )}
            </div>

            <div className="flex flex-wrap gap-2 text-xs font-bold text-suave">
              {comercio.tiempoMin && <span className="chip bg-fondo py-1.5"><Clock className="size-3.5" /> Llega en {tiempoTexto(comercio)}</span>}
              <span className="chip bg-fondo py-1.5"><Bike className="size-3.5" /> Domicilio {pesos(tarifa)}</span>
            </div>

            {sugeridos.length > 0 && (
              <div>
                <p className="mb-2 text-sm font-black">También te puede gustar</p>
                <Carrusel flechas={false} className="-mx-5 gap-2 px-5 pb-1">
                  {sugeridos.map((x) => (
                    <button key={x.id} onClick={() => onElegir(x)} className="w-24 shrink-0 text-left">
                      <FotoProducto producto={x} comercio={comercio} className="h-20 w-24 text-4xl" />
                      <p className="mt-1 line-clamp-2 text-xs font-bold leading-tight">{x.nombre}</p>
                      <p className="text-xs font-black text-trae-verde-oscuro">{pesos(x.precio)}</p>
                    </button>
                  ))}
                </Carrusel>
              </div>
            )}
          </div>
        </div>

        {/* Cantidad y agregar */}
        {comercio.abierto ? (
          <div className="flex items-center gap-3 border-t border-linea p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <div className="flex items-center gap-1 rounded-full bg-fondo p-1">
              <button className="btn-icono size-10 bg-white shadow-sm" onClick={() => setCantidad((n) => Math.max(1, n - 1))} aria-label="Menos">
                <Minus className="size-4" strokeWidth={3} />
              </button>
              <span className="w-8 text-center text-lg font-black" aria-live="polite">{cantidad}</span>
              <button className="btn-icono size-10 bg-white shadow-sm" onClick={() => setCantidad((n) => Math.min(99, n + 1))} aria-label="Más">
                <Plus className="size-4" strokeWidth={3} />
              </button>
            </div>
            <button className="btn-verde flex-1 justify-between py-3.5 text-base" onClick={() => onAgregar(cantidad)}>
              <span>{enCarrito ? 'Actualizar' : 'Agregar'}</span>
              <span>{pesos(p.precio * cantidad)}</span>
            </button>
          </div>
        ) : (
          <p className="border-t border-linea p-4 text-center text-sm font-bold text-red-700">Este negocio está cerrado ahora mismo.</p>
        )}
      </article>
    </div>,
    document.body,
  )
}
