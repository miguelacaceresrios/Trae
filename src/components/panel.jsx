// Piezas compartidas de los paneles de comercio y administración.
import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Bell, BellOff, Camera, ChevronDown, Clock, FlaskConical, GripVertical, ImageOff, LoaderCircle, MapPin, Phone, StickyNote, Bike } from 'lucide-react'
import { ESTADOS, FLUJO, emojiProducto, enlaceMapa, pesos } from '../lib/constants'
import { toast } from '../lib/avisos'
import { activarAudio, sonar, useAudioListo, useSonido } from '../lib/alertas'
import { DEMO, simularPedidoDemo, subirFoto } from '../lib/db'
import { prepararFoto } from '../lib/fotos'
import { EstadoBadge, Linea } from './ui'

// ---------- Fotos ----------

// Hook para elegir, reducir y subir una foto de un negocio o producto.
function useSubirFoto(tabla, fila, tipo) {
  const [cargando, setCargando] = useState(false)
  const elegir = async (e) => {
    const archivo = e.target.files?.[0]
    e.target.value = ''
    if (!archivo) return
    setCargando(true)
    try {
      await subirFoto(tabla, fila.id, await prepararFoto(archivo, tipo))
      toast('Foto actualizada')
    } catch (err) {
      toast(err.message || 'No se pudo subir la foto', 'error')
    } finally {
      setCargando(false)
    }
  }
  const quitar = async () => {
    try {
      await subirFoto(tabla, fila.id, '')
      toast('Foto quitada')
    } catch (err) {
      toast(err.message, 'error')
    }
  }
  return { cargando, elegir, quitar }
}

// Miniatura tocable: al tocarla se elige una foto nueva para el producto.
export function FotoEditable({ producto, children }) {
  const { cargando, elegir } = useSubirFoto('productos', producto, 'producto')
  return (
    <label className="relative shrink-0 cursor-pointer rounded-2xl focus-within:ring-4 focus-within:ring-trae-verde/30" title="Cambiar foto">
      <input type="file" accept="image/*" className="sr-only" onChange={elegir} aria-label={`Foto de ${producto.nombre}`} />
      {children}
      <span className="absolute -bottom-1 -right-1 grid size-6 place-items-center rounded-full bg-trae-azul text-white ring-2 ring-white">
        {cargando ? <LoaderCircle className="size-3.5 animate-spin" /> : <Camera className="size-3.5" />}
      </span>
    </label>
  )
}

// Bloque de foto de portada del negocio, con vista previa y consejos.
export function FotoNegocio({ comercio, vista }) {
  const { cargando, elegir, quitar } = useSubirFoto('comercios', comercio, 'negocio')
  return (
    <div className="grid gap-3 sm:grid-cols-[14rem_1fr] sm:items-center">
      <div className="relative aspect-[3/2] overflow-hidden rounded-2xl bg-fondo">{vista}</div>
      <div>
        <p className="font-black">Foto de portada</p>
        <p className="mb-3 text-sm text-suave">Horizontal, con buena luz y sin texto encima. Es lo primero que ve el cliente.</p>
        <div className="flex flex-wrap gap-2">
          <label className="btn-azul cursor-pointer focus-within:ring-4 focus-within:ring-trae-azul/30">
            <input type="file" accept="image/*" className="sr-only" onChange={elegir} />
            {cargando ? <LoaderCircle className="size-4 animate-spin" /> : <Camera className="size-4" />} {comercio.foto ? 'Cambiar foto' : 'Subir foto'}
          </label>
          {comercio.foto && (
            <button type="button" className="btn-borde" onClick={quitar}>
              <ImageOff className="size-4" /> Quitar
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ---------- Tiempo ----------

export function useAhora(cada = 30000) {
  const [ahora, setAhora] = useState(Date.now())
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), cada)
    return () => clearInterval(t)
  }, [cada])
  return ahora
}

export const minutosDesde = (ts, ahora = Date.now()) => Math.max(0, Math.floor((ahora - new Date(ts).getTime()) / 60000))

export const haceCuanto = (ts, ahora) => {
  const m = minutosDesde(ts, ahora)
  if (m < 1) return 'ahora'
  if (m < 60) return `hace ${m} min`
  const h = Math.floor(m / 60)
  return h < 24 ? `hace ${h} h` : new Date(ts).toLocaleDateString('es-CO', { day: 'numeric', month: 'short' })
}

// Momento desde el que se mide la espera: el último cambio de estado.
const desdeUltimoCambio = (p) => p.historial[p.historial.length - 1]?.at || p.creado

// ---------- Estructura ----------

export function PanelLayout({ encabezado, items, actual, onChange, children }) {
  return (
    <div className="md:grid md:grid-cols-[14rem_1fr] md:gap-6">
      {/* En celular el aside "se disuelve" (contents) para que las pestañas puedan quedarse pegadas en toda la página */}
      <aside className="max-md:contents md:sticky md:top-20 md:self-start">
        {encabezado}
        {/* Celular: pestañas horizontales, pegadas debajo de la barra superior */}
        <nav className="sin-scroll sticky top-16 z-20 -mx-4 mb-4 flex gap-2 overflow-x-auto border-b border-linea/70 bg-fondo/90 px-4 py-2 backdrop-blur md:hidden">
          {items.map((it) => (
            <button
              key={it.id}
              onClick={() => onChange(it.id)}
              className={`btn btn-sm shrink-0 whitespace-nowrap ${actual === it.id ? 'btn-azul' : 'btn-borde'}`}
            >
              <it.icono className="size-4" /> {it.label}
              {it.badge > 0 && <Badge activo={actual === it.id}>{it.badge}</Badge>}
            </button>
          ))}
        </nav>
        {/* Escritorio: barra lateral */}
        <nav className="card hidden p-2 md:block">
          {items.map((it) => (
            <button
              key={it.id}
              onClick={() => onChange(it.id)}
              className={`flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left text-sm font-bold transition ${
                actual === it.id ? 'bg-trae-azul text-white' : 'text-suave hover:bg-fondo hover:text-trae-azul'
              }`}
            >
              <it.icono className="size-5" /> <span className="flex-1">{it.label}</span>
              {it.badge > 0 && <Badge activo={actual === it.id}>{it.badge}</Badge>}
            </button>
          ))}
        </nav>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  )
}

function Badge({ activo, children }) {
  return (
    <span className={`grid min-w-5 place-items-center rounded-full px-1.5 text-xs font-black ${activo ? 'bg-trae-amarillo text-trae-azul' : 'bg-trae-verde-oscuro text-white'}`}>
      {children}
    </span>
  )
}

export function EncabezadoPanel({ icono, titulo, subtitulo, children }) {
  return (
    <div className="mb-4 flex items-center gap-3 md:mb-5 md:flex-col md:items-start">
      {icono}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-xl font-black leading-tight">{titulo}</h1>
        {subtitulo && <div className="text-sm text-suave">{subtitulo}</div>}
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  )
}

export function Titulo({ children, extra }) {
  return (
    <div className="mb-3 flex flex-wrap items-center gap-2">
      <h2 className="min-w-0 flex-1 truncate text-lg font-black sm:text-xl">{children}</h2>
      {extra}
    </div>
  )
}

export function Stat({ titulo, valor, icono: Icono, tono = 'bg-trae-amarillo-claro' }) {
  return (
    <div className="card flex items-center gap-3 px-3 py-2.5 sm:p-4">
      {Icono && <span className={`hidden size-11 shrink-0 place-items-center rounded-2xl sm:grid ${tono}`}><Icono className="size-5" /></span>}
      <div className="min-w-0">
        <p className="truncate text-xs font-semibold leading-tight text-suave">{titulo}</p>
        <p className="truncate text-lg font-black sm:text-xl">{valor}</p>
      </div>
    </div>
  )
}

// ---------- Controles ----------

export function BotonSonido() {
  const { activo, alternar } = useSonido()
  return (
    <button
      onClick={alternar}
      className={`btn-sm ${activo ? 'btn-suave !bg-trae-verde-claro !text-trae-verde-oscuro' : 'btn-borde !text-suave'}`}
      title={activo ? 'Silenciar alertas' : 'Activar alertas sonoras'}
      aria-label={activo ? 'Sonido activo: silenciar alertas' : 'Sin sonido: activar alertas'}
    >
      {activo ? <Bell className="size-4" /> : <BellOff className="size-4" />}
      <span className="hidden sm:inline">{activo ? 'Sonido activo' : 'Sin sonido'}</span>
    </button>
  )
}

// Aviso grande cuando el sonido está activado pero el navegador aún no lo permite.
// Sin este toque, el timbre de pedido nuevo NO suena.
export function AvisoActivarAlertas() {
  const { activo } = useSonido()
  const listo = useAudioListo()
  if (!activo || listo) return null
  return (
    <button
      onClick={() => {
        activarAudio()
        sonar()
      }}
      className="mb-4 flex w-full animate-entrar items-center gap-3 rounded-3xl bg-trae-amarillo p-4 text-left shadow-suave ring-2 ring-trae-azul/10 transition active:scale-[0.99]"
    >
      <span className="grid size-12 shrink-0 animate-bounce place-items-center rounded-full bg-trae-azul text-trae-amarillo">
        <Bell className="size-6" />
      </span>
      <span className="flex-1">
        <span className="block font-black">Toca aquí para activar las alertas de pedidos</span>
        <span className="block text-sm font-semibold text-trae-azul/75">Sin este toque, el celular no puede sonar cuando entre un pedido.</span>
      </span>
    </button>
  )
}

// Solo en la vista previa: crea un pedido para probar la alerta.
export function BotonSimular({ comercioId }) {
  if (!DEMO) return null
  return (
    <button onClick={() => simularPedidoDemo(comercioId)} className="btn-suave btn-sm">
      <FlaskConical className="size-4" /> Simular pedido
    </button>
  )
}

export function useSonidoActivo() {
  return useSonido().activo
}

// ---------- Tablero por columnas ----------

// columnas: [{ id, titulo, estados: [...], icono, vacio }]
// zonas: destinos extra que aparecen solo al arrastrar (Entregado, Cancelar…): [{ id, titulo, icono, tono }]
// validar(pedido, destinoId) → null si se puede soltar ahí, o el motivo si no.
// onSoltar(pedido, destinoId) → mueve el pedido.
export function Tablero({ columnas, pedidos, render, zonas = [], validar, onSoltar }) {
  const [movil, setMovil] = useState(columnas[0].id)
  const [arrastre, setArrastre] = useState(null) // { pedido, x, y, sobre }
  const actual = useRef(null) // copia sin re-render, para decidir al soltar
  const de = (col) => pedidos.filter((p) => col.estados.includes(p.estado))
  const columnaDe = (p) => columnas.find((c) => c.estados.includes(p.estado))?.id
  const motivo = (p, destino) => (!destino || destino === columnaDe(p) ? undefined : validar?.(p, destino) ?? null)
  const activo = Boolean(onSoltar)

  const mover = (pedido, x, y) => {
    const el = document.elementsFromPoint(x, y).find((e) => e.closest?.('[data-columna]'))
    actual.current = { pedido, x, y, sobre: el?.closest('[data-columna]').dataset.columna || null }
    setArrastre(actual.current)
  }
  const soltar = () => {
    const a = actual.current
    actual.current = null
    setArrastre(null)
    if (!a?.sobre) return
    const m = motivo(a.pedido, a.sobre)
    if (m === null) onSoltar(a.pedido, a.sobre)
    else if (m) toast(m, 'error')
  }
  // Clase de cada destino según si se puede soltar ahí
  const estiloDestino = (id) => {
    if (!arrastre || id === columnaDe(arrastre.pedido)) return ''
    const m = motivo(arrastre.pedido, id)
    if (m) return 'opacity-40'
    return arrastre.sobre === id ? 'ring-4 ring-trae-verde bg-trae-verde-claro' : 'ring-2 ring-trae-verde/50'
  }

  return (
    <>
      {activo && (
        <p className="mb-3 hidden items-center gap-1.5 text-xs font-semibold text-suave md:flex">
          <GripVertical className="size-4" /> Arrastra una tarjeta a otra columna para avanzar el pedido.
        </p>
      )}

      {/* Celular: selector de columna (también sirve para soltar tarjetas) */}
      <div className="mb-3 grid gap-1 rounded-2xl bg-white p-1 shadow-suave md:hidden" style={{ gridTemplateColumns: `repeat(${columnas.length}, 1fr)` }}>
        {columnas.map((c) => {
          const n = de(c).length
          return (
            <button
              key={c.id}
              data-columna={c.id}
              onClick={() => setMovil(c.id)}
              className={`flex flex-col items-center rounded-xl py-1.5 text-mini font-extrabold leading-tight transition ${movil === c.id ? 'bg-trae-azul text-white' : 'text-suave'} ${estiloDestino(c.id)}`}
            >
              <span className="text-lg font-black">{n}</span>
              {c.corto || c.titulo}
            </button>
          )
        })}
      </div>
      {activo && <p className="-mt-1 mb-3 text-center text-mini font-semibold text-suave md:hidden">Mantén presionada una tarjeta y suéltala en otra columna.</p>}

      <div className={`grid gap-4 ${columnas.length === 4 ? 'md:grid-cols-2 xl:grid-cols-4' : 'md:grid-cols-3'}`}>
        {columnas.map((c) => {
          const lista = de(c)
          return (
            <section key={c.id} className={`${movil === c.id ? '' : 'max-md:hidden'} min-w-0`}>
              <header className="mb-2 hidden items-center gap-2 px-1 md:flex">
                <c.icono className="size-4 text-suave" />
                <h3 className="flex-1 text-sm font-black text-suave">{c.titulo}</h3>
                <span className={`grid min-w-6 place-items-center rounded-full px-1.5 text-xs font-black ${lista.length ? 'bg-trae-azul text-white' : 'bg-linea text-suave'}`}>
                  {lista.length}
                </span>
              </header>
              <div data-columna={c.id} className={`space-y-3 rounded-3xl transition md:min-h-40 md:bg-black/[0.025] md:p-2 ${estiloDestino(c.id)}`}>
                {lista.map((p) => (
                  <TarjetaArrastrable
                    key={p.id}
                    activo={activo}
                    arrastrando={arrastre?.pedido.id === p.id}
                    onMover={(x, y) => mover(p, x, y)}
                    onSoltar={soltar}
                    onCancelar={() => {
                      actual.current = null
                      setArrastre(null)
                    }}
                  >
                    {render(p)}
                  </TarjetaArrastrable>
                ))}
                {!lista.length && (
                  <p className="rounded-2xl border-2 border-dashed border-linea p-6 text-center text-sm font-semibold text-suave">
                    {arrastre && !motivo(arrastre.pedido, c.id) && arrastre.sobre === c.id ? 'Suéltalo aquí' : c.vacio}
                  </p>
                )}
              </div>
            </section>
          )
        })}
      </div>

      {arrastre && createPortal(
        <>
          {/* Zonas extra (Entregado, Cancelar) */}
          {zonas.length > 0 && (
            <div className="fixed inset-x-0 bottom-0 z-[60] flex justify-center gap-3 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {zonas.map((z) => (
                <div
                  key={z.id}
                  data-columna={z.id}
                  className={`flex animate-subir items-center gap-2 rounded-2xl px-5 py-4 font-black text-white shadow-elevada transition ${z.tono} ${
                    motivo(arrastre.pedido, z.id) ? 'opacity-40' : arrastre.sobre === z.id ? 'scale-110 ring-4 ring-white' : ''
                  }`}
                >
                  <z.icono className="size-5" /> {z.titulo}
                </div>
              ))}
            </div>
          )}
          {/* La tarjeta que sigue al cursor o al dedo */}
          <div
            className="pointer-events-none fixed z-[70] w-60 -translate-x-1/2 -translate-y-1/2 rotate-3 rounded-2xl bg-white p-3 shadow-elevada ring-2 ring-trae-amarillo"
            style={{ left: arrastre.x, top: arrastre.y }}
          >
            <p className="flex items-center gap-2 font-black">
              {arrastre.pedido.codigo} <EstadoBadge estado={arrastre.pedido.estado} />
            </p>
            <p className="truncate text-sm">
              {arrastre.pedido.items.slice(0, 3).map((i) => emojiProducto(i.nombre)).join(' ')} {arrastre.pedido.cliente.nombre}
            </p>
            <p className={`mt-1 text-xs font-bold ${arrastre.sobre && motivo(arrastre.pedido, arrastre.sobre) ? 'text-red-600' : 'text-trae-verde-oscuro'}`}>
              {!arrastre.sobre || arrastre.sobre === columnaDe(arrastre.pedido)
                ? 'Llévala a otra columna'
                : motivo(arrastre.pedido, arrastre.sobre) || 'Suelta para mover'}
            </p>
          </div>
        </>,
        document.body,
      )}
    </>
  )
}

// Envuelve una tarjeta para poder arrastrarla.
// Mouse: arrastre directo tras moverlo unos píxeles. Dedo: mantener presionado ~0,3 s.
// No arranca desde controles (botones de acción, listas, enlaces).
function TarjetaArrastrable({ activo, arrastrando, onMover, onSoltar, onCancelar, children }) {
  const ref = useRef(null)
  const info = useRef({ activo: false })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const bloquear = (e) => info.current.activo && e.cancelable && e.preventDefault()
    el.addEventListener('touchmove', bloquear, { passive: false })
    return () => el.removeEventListener('touchmove', bloquear)
  }, [])

  if (!activo) return <div>{children}</div>

  const empezar = (x, y) => {
    info.current.activo = true
    navigator.vibrate?.(15)
    onMover(x, y)
  }
  const terminar = (ok) => {
    clearTimeout(info.current.timer)
    if (!info.current.activo) return
    info.current.activo = false
    info.current.reciente = true
    setTimeout(() => (info.current.reciente = false), 80)
    ok ? onSoltar() : onCancelar()
  }

  return (
    <div
      ref={ref}
      className={`transition ${arrastrando ? 'scale-95 opacity-40' : ''}`}
      style={{ WebkitTouchCallout: 'none' }}
      onContextMenu={(e) => info.current.timer && e.preventDefault()}
      onPointerDown={(e) => {
        if (e.button !== 0 || e.target.closest('select, a, input, textarea, [data-no-arrastre]')) return
        info.current = { activo: false, x0: e.clientX, y0: e.clientY, tipo: e.pointerType, timer: null }
        if (e.pointerType !== 'mouse') info.current.timer = setTimeout(() => empezar(info.current.x0, info.current.y0), 300)
      }}
      onPointerMove={(e) => {
        const i = info.current
        if (!i.x0) return
        if (!i.activo) {
          const movido = Math.hypot(e.clientX - i.x0, e.clientY - i.y0)
          if (i.tipo === 'mouse' && e.buttons === 1 && movido > 8) {
            e.currentTarget.setPointerCapture?.(e.pointerId)
            empezar(e.clientX, e.clientY)
          } else if (i.tipo !== 'mouse' && movido > 10) clearTimeout(i.timer)
          return
        }
        onMover(e.clientX, e.clientY)
      }}
      onPointerUp={() => {
        info.current.x0 = 0
        terminar(true)
      }}
      onPointerCancel={() => {
        info.current.x0 = 0
        terminar(false)
      }}
      onClickCapture={(e) => {
        if (info.current.reciente) {
          e.stopPropagation()
          e.preventDefault()
        }
      }}
    >
      {children}
    </div>
  )
}

// Avanza un pedido paso a paso hasta el estado destino (las reglas las valida el servidor).
export async function avanzarHasta(pedido, destino, cambiarEstado) {
  if (destino === 'cancelado') return cambiarEstado(pedido.id, 'cancelado')
  let actual = pedido.estado
  while (FLUJO.indexOf(actual) < FLUJO.indexOf(destino)) {
    const siguiente = FLUJO[FLUJO.indexOf(actual) + 1]
    await cambiarEstado(pedido.id, siguiente)
    // Al marcar "listo" con domiciliario ya asignado, el servidor lo pasa solo a "asignado".
    actual = siguiente === 'listo' && pedido.domiciliarioId ? 'asignado' : siguiente
  }
}

// ---------- Tarjeta compacta de pedido ----------

export function PedidoTarjeta({ pedido: p, comercio, domiciliario, ahora, mostrarComision, limiteMin = 8, children, extra }) {
  const [abierto, setAbierto] = useState(false)
  const espera = minutosDesde(desdeUltimoCambio(p), ahora)
  const atrasado = ['realizado', 'listo'].includes(p.estado) && espera >= limiteMin

  return (
    <article
      className={`card animate-entrar overflow-hidden ${p.estado === 'realizado' ? 'ring-2 ring-trae-amarillo' : ''} ${atrasado ? 'ring-2 ring-red-400' : ''}`}
    >
      <button onClick={() => setAbierto(!abierto)} className="block w-full p-4 text-left" aria-expanded={abierto}>
        <div className="mb-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 whitespace-nowrap">
          <span className="font-black">{p.codigo}</span>
          <EstadoBadge estado={p.estado} />
          <span className={`ml-auto flex shrink-0 items-center gap-1 text-xs font-bold ${atrasado ? 'text-red-600' : 'text-suave'}`}>
            <Clock className="size-3.5" /> {haceCuanto(desdeUltimoCambio(p), ahora)}
          </span>
        </div>
        {comercio && <p className="truncate text-sm font-extrabold">{comercio.emoji} {comercio.nombre}</p>}
        <div className="mt-1 flex flex-wrap gap-1">
          {p.items.slice(0, 4).map((i) => (
            <span key={i.productoId} className="inline-flex items-center gap-1 rounded-full bg-fondo py-0.5 pl-1 pr-2 text-xs font-bold">
              <span className="text-sm">{emojiProducto(i.nombre)}</span> {i.cantidad}× <span className="max-w-28 truncate font-semibold text-suave">{i.nombre}</span>
            </span>
          ))}
          {p.items.length > 4 && <span className="rounded-full bg-fondo px-2 py-0.5 text-xs font-bold text-suave">+{p.items.length - 4}</span>}
        </div>
        <div className="mt-2 flex items-center justify-between">
          <span className="truncate text-sm font-semibold">{p.cliente.nombre}</span>
          <span className="flex items-center gap-1 font-black">
            {pesos(p.total)} <ChevronDown className={`size-4 text-suave transition ${abierto ? 'rotate-180' : ''}`} />
          </span>
        </div>
        {atrasado && (
          <p className="mt-2 rounded-xl bg-red-50 px-2 py-1 text-xs font-bold text-red-700">
            {p.estado === 'realizado' ? `Esperando confirmación hace ${espera} min` : `Listo hace ${espera} min sin recoger`}
          </p>
        )}
      </button>

      {abierto && (
        <div className="animate-entrar space-y-2 border-t border-linea px-4 pb-1 pt-3 text-sm">
          <p className="flex items-center gap-2">
            <Phone className="size-4 shrink-0 text-suave" />
            <a className="font-semibold underline decoration-dotted" href={`tel:${p.cliente.telefono}`}>{p.cliente.telefono}</a>
          </p>
          <p className="flex items-start gap-2">
            <MapPin className="mt-0.5 size-4 shrink-0 text-suave" />
            <span>{p.direccion}{p.referencia && <span className="text-suave"> · {p.referencia}</span>}
            {enlaceMapa(p.ubicacion) && (
              <a className="ml-1 inline-flex items-center gap-1 whitespace-nowrap font-bold text-trae-azul underline decoration-dotted" href={enlaceMapa(p.ubicacion)} target="_blank" rel="noreferrer">Abrir en el mapa</a>
            )}
          </span>
          </p>
          {p.notas && (
            <p className="flex items-start gap-2 rounded-xl bg-trae-amarillo-claro px-2 py-1.5 font-semibold">
              <StickyNote className="mt-0.5 size-4 shrink-0" /> {p.notas}
            </p>
          )}
          <ul className="space-y-0.5 rounded-xl bg-fondo p-2">
            {p.items.map((i) => (
              <li key={i.productoId} className="flex justify-between gap-2">
                <span>{emojiProducto(i.nombre)} <b>{i.cantidad}×</b> {i.nombre}</span>
                <span className="font-semibold">{pesos(i.precio * i.cantidad)}</span>
              </li>
            ))}
          </ul>
          <div className="space-y-0.5">
            <Linea etiqueta="Productos" valor={pesos(p.subtotal)} />
            <Linea etiqueta="Domicilio" valor={pesos(p.domicilio)} />
            {p.descuento > 0 && <Linea etiqueta={`Cupón ${p.cuponCodigo}${p.cuponAsume ? ` (asume ${p.cuponAsume === 'trae' ? 'TRÁE' : 'el negocio'})` : ''}`} valor={`−${pesos(p.descuento)}`} />}
            {mostrarComision && <Linea etiqueta={`Comisión TRÁE (${p.comisionPct}%)`} valor={pesos(p.comision)} />}
            <Linea etiqueta="Pago" valor={p.pago} />
          </div>
          {domiciliario && <p className="flex items-center gap-1.5 font-bold text-trae-verde-oscuro"><Bike className="size-4" /> {domiciliario.nombre}</p>}
          {extra}
          <p className="pb-2 text-xs text-suave">{ESTADOS[p.estado].label}</p>
        </div>
      )}

      {children && <div data-no-arrastre className="flex flex-wrap gap-2 px-4 pb-4">{children}</div>}
    </article>
  )
}
