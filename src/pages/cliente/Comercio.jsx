import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft, Banknote, Bike, Check, ChevronRight, Clock, Flame, Hand, MapPin, MessageCircle, Minus, Plus, Receipt, Search, Share2,
  ShoppingBag, Smartphone, X,
} from 'lucide-react'
import { useDB } from '../../lib/db'
import { useCart } from '../../lib/cart'
import { emojiProducto, enPromo, pagosDe, pesos, tiempoTexto, vigente, whatsapp } from '../../lib/constants'
import { confirmar, toast } from '../../lib/avisos'
import { useMisCupones, usarCupon } from '../../lib/cupones'
import { useArrastrable } from '../../lib/arrastre'
import { Avatar, Franja, IconoCategoria, Vacio, tonoDe } from '../../components/ui'
import { CuponTicket, EtiquetaDescuento, FotoProducto, Precio, PromoCarrusel } from '../../components/promo'
import { BordeOnda } from '../../components/ilustraciones'
import ProductoDetalle from '../../components/ProductoDetalle'

const PISTA = 'trae_pista_arrastre'
const ICONO_PAGO = { efectivo: Banknote, nequi: Smartphone, daviplata: Smartphone }

export default function Comercio() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const db = useDB()
  const { cart, cambiar, vaciar, cantidad } = useCart()
  const [q, setQ] = useState('')
  const [pista, setPista] = useState(() => {
    try {
      return !localStorage.getItem(PISTA)
    } catch {
      return false
    }
  })
  const { activo } = useMisCupones()
  const comercio = db.comercios.find((c) => c.id === id && c.activo)

  if (!comercio) {
    return <Vacio titulo="Este negocio no está disponible" accion={<Link to="/" className="btn-verde">Ver otros negocios</Link>} />
  }

  const todos = db.productos.filter((p) => p.comercioId === id && p.activo)
  const productos = q ? todos.filter((p) => p.nombre.toLowerCase().includes(q.toLowerCase())) : todos
  const esEste = cart.comercioId === id
  const cantDe = (pid) => (esEste ? cart.items[pid] || 0 : 0)
  const total = esEste ? Object.entries(cart.items).reduce((s, [pid, n]) => s + (todos.find((p) => p.id === pid)?.precio || 0) * n, 0) : 0
  const seleccionado = todos.find((p) => p.id === params.get('p'))
  const muestras = [...new Set(todos.map((p) => emojiProducto(p.nombre, comercio.emoji)))].slice(0, 4)
  const faltaMinimo = comercio.pedidoMinimo > 0 && esEste && total < comercio.pedidoMinimo ? comercio.pedidoMinimo - total : 0

  // Agrega `n` unidades (o fija la cantidad exacta si `fijar`).
  const agregar = async (p, n = 1, fijar = false) => {
    if (cart.comercioId && !esEste) {
      const otro = db.comercios.find((c) => c.id === cart.comercioId)
      const ok = await confirmar('¿Empezar un carrito nuevo?', {
        detalle: `Tu carrito tiene productos de ${otro?.nombre || 'otro negocio'}. Cada pedido es de un solo negocio.`,
        aceptar: 'Sí, empezar',
      })
      if (!ok) return false
      vaciar()
    }
    const actual = cart.comercioId === id ? cart.items[p.id] || 0 : 0
    cambiar(id, p.id, fijar ? n - actual : n)
    return true
  }

  const abrir = (p) => setParams({ p: p.id }, { replace: Boolean(seleccionado) })
  const cerrar = () => setParams({}, { replace: true })
  const compartir = async () => {
    const url = location.href.split('?')[0]
    const texto = `Mira ${comercio.nombre} en TRÁE 🛵`
    if (navigator.share) {
      try {
        await navigator.share({ title: comercio.nombre, text: texto, url })
      } catch {}
    } else {
      window.open(whatsapp('', `${texto} ${url}`), '_blank')
    }
  }
  const quitarPista = () => {
    setPista(false)
    try {
      localStorage.setItem(PISTA, '1')
    } catch {}
  }

  const ofertas = todos.filter(enPromo)
  const promos = db.promociones.filter((p) => p.comercioId === id && vigente(p))
  const cupones = db.cupones.filter((k) => k.comercioId === id && k.publico && vigente(k))
  const pagos = pagosDe(comercio)

  const tarjeta = (p) => (
    <TarjetaProducto
      key={p.id}
      p={p}
      comercio={comercio}
      n={cantDe(p.id)}
      onAbrir={() => abrir(p)}
      onMas={() => agregar(p)}
      onMenos={() => cambiar(id, p.id, -1)}
      onArrastrar={async () => {
        if (await agregar(p)) {
          toast(`${p.nombre} al carrito`)
          quitarPista()
        }
      }}
    />
  )

  return (
    <>
      {/* Portada */}
      <Franja className={`overflow-hidden pb-14 pt-3 ${tonoDe(comercio.id)}`}>
        <div className="pointer-events-none absolute -right-2 top-2 flex rotate-6 gap-1 opacity-90 sm:right-6">
          {muestras.map((e, i) => (
            <span key={e} className="animate-flotar drop-shadow-sm" style={{ fontSize: i === 0 ? '4rem' : '2.6rem', animationDelay: `${i * 0.4}s` }}>{e}</span>
          ))}
        </div>
        <div className="relative flex gap-2">
          <button onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/'))} className="btn-icono bg-white shadow-suave" aria-label="Volver">
            <ArrowLeft className="size-5" />
          </button>
          <button onClick={compartir} className="btn-icono bg-white shadow-suave" aria-label="Compartir negocio">
            <Share2 className="size-5" />
          </button>
        </div>
        <div className="relative mt-14 flex items-end gap-4">
          <span className="rounded-[1.6rem] bg-white p-1.5 shadow-elevada"><Avatar comercio={comercio} tam="lg" /></span>
          <div className="min-w-0 pb-1">
            <p className="flex items-center gap-1 text-xs font-extrabold uppercase tracking-wide text-suave">
              <IconoCategoria nombre={comercio.categoria} className="size-3.5" /> {comercio.categoria}
            </p>
            <h1 className="text-[1.75rem] leading-[1.05] sm:text-4xl">{comercio.nombre}</h1>
          </div>
        </div>
        {comercio.descripcion && <p className="relative mt-2 max-w-xl text-sm font-semibold text-trae-azul/75">{comercio.descripcion}</p>}
        <BordeOnda className="pointer-events-none absolute -bottom-14 left-1/2 w-screen -translate-x-1/2" />
      </Franja>

      {/* Datos clave */}
      <section className="card relative -mt-4 mb-4 grid grid-cols-2 divide-linea overflow-hidden sm:grid-cols-4 sm:divide-x">
        <Dato icono={Clock} titulo={comercio.abierto ? 'Abierto' : 'Cerrado'} tono={comercio.abierto ? 'text-trae-verde-oscuro' : 'text-red-600'}>
          {comercio.abierto ? 'Recibiendo pedidos' : 'Vuelve más tarde'}
        </Dato>
        <Dato icono={Bike} titulo={tiempoTexto(comercio) || '—'}>Tiempo de entrega</Dato>
        <Dato icono={MapPin} titulo={pesos(db.config.tarifaDomicilio)}>Domicilio</Dato>
        <Dato icono={Receipt} titulo={comercio.pedidoMinimo ? pesos(comercio.pedidoMinimo) : 'Sin mínimo'}>Pedido mínimo</Dato>
      </section>

      <div className="mb-5 flex flex-wrap items-center gap-2 text-xs font-bold">
        <span className="text-suave">Aceptan:</span>
        {pagos.map((m) => {
          const I = ICONO_PAGO[m.id]
          return <span key={m.id} className="chip bg-white ring-1 ring-linea"><I className="size-3.5 text-trae-verde" /> {m.id === 'efectivo' ? 'Efectivo' : m.label}</span>
        })}
        {comercio.telefono && (
          <a href={whatsapp(comercio.telefono, `Hola ${comercio.nombre}, te escribo desde TRÁE`)} target="_blank" rel="noreferrer" className="btn-whatsapp btn-sm ml-auto">
            <MessageCircle className="size-3.5" /> Escribir
          </a>
        )}
      </div>

      {!comercio.abierto && (
        <p className="mb-4 rounded-2xl bg-red-50 p-3 text-sm font-bold text-red-800">
          Este negocio está cerrado en este momento. Puedes ver su menú, pero no recibe pedidos.
        </p>
      )}

      {todos.length > 6 && (
        <div className="relative mb-4">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-suave" />
          <input className="input pl-12" placeholder={`Buscar en ${comercio.nombre}`} value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      )}

      {!q && promos.length > 0 && (
        <section className="mb-5">
          <PromoCarrusel promos={promos} comercios={[comercio]} />
        </section>
      )}

      {!q && cupones.length > 0 && (
        <section className="mb-5 space-y-2">
          {cupones.map((k) => (
            <CuponTicket
              key={k.id}
              cupon={k}
              comercio={k.comercioId ? comercio : null}
              compacto
              accion={
                <button className={`btn-sm ${activo === k.codigo ? 'btn-verde' : 'btn-amarillo'}`} onClick={() => usarCupon(activo === k.codigo ? null : k.codigo)}>
                  {activo === k.codigo ? <><Check className="size-4" /> Lo usaré</> : 'Usar'}
                </button>
              }
            />
          ))}
        </section>
      )}

      {pista && comercio.abierto && todos.length > 0 && (
        <p className="mb-4 flex items-center gap-2 rounded-2xl bg-trae-azul px-4 py-3 text-sm font-bold text-white">
          <Hand className="size-5 shrink-0 animate-bounce text-trae-amarillo" />
          <span className="flex-1">Truco: mantén presionado un producto y arrástralo al carrito.</span>
          <button onClick={quitarPista} className="btn-icono size-8 hover:bg-white/10" aria-label="Entendido"><X className="size-4" /></button>
        </p>
      )}

      {!q && ofertas.length > 0 && (
        <Seccion titulo={<><Flame className="size-5 text-red-600" /> En promoción</>}>{ofertas.map(tarjeta)}</Seccion>
      )}

      <Seccion titulo={q ? 'Resultados' : 'Menú'}>{(q ? productos : productos.filter((p) => !enPromo(p))).map(tarjeta)}</Seccion>
      {!productos.length && <Vacio titulo={q ? 'Sin resultados' : 'Este negocio aún no tiene productos'} />}

      {esEste && cantidad > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(6.75rem+env(safe-area-inset-bottom))] z-20 px-4 md:bottom-4">
          <Link
            to="/carrito"
            data-destino-carrito
            className="btn-verde mx-auto flex w-full max-w-xl animate-subir flex-col items-stretch gap-0 rounded-3xl py-3 pl-3 pr-4 shadow-elevada"
          >
            <span className="flex justify-between">
              <span className="flex items-center gap-2">
                <span key={cantidad} className="grid size-8 animate-pop place-items-center rounded-full bg-white/20 text-sm font-black">{cantidad}</span>
                Ver carrito
              </span>
              <span className="flex items-center gap-1">{pesos(total)} <ChevronRight className="size-5" /></span>
            </span>
            {faltaMinimo > 0 && (
              <span className="mt-2 block text-left text-xs font-bold text-white/90">
                Te faltan {pesos(faltaMinimo)} para el pedido mínimo
                <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-white/25">
                  <span className="block h-full rounded-full bg-trae-amarillo" style={{ width: `${(total / comercio.pedidoMinimo) * 100}%` }} />
                </span>
              </span>
            )}
          </Link>
        </div>
      )}
      {esEste && cantidad > 0 && <div className="h-24" aria-hidden />}
      {!esEste && cart.comercioId && (
        <p className="mt-4 flex items-center gap-2 text-sm text-suave">
          <ShoppingBag className="size-4" /> Tienes un carrito abierto en otro negocio.
          <Link to="/carrito" className="font-bold underline">Ver</Link>
        </p>
      )}

      {seleccionado && (
        <ProductoDetalle
          producto={seleccionado}
          comercio={comercio}
          tarifa={db.config.tarifaDomicilio}
          enCarrito={cantDe(seleccionado.id)}
          otros={todos}
          onElegir={abrir}
          onCerrar={cerrar}
          onAgregar={async (n) => {
            if (await agregar(seleccionado, n, true)) {
              toast(`${seleccionado.nombre} × ${n} en tu carrito`)
              cerrar()
            }
          }}
        />
      )}
    </>
  )
}

function Seccion({ titulo, children }) {
  return (
    <section className="mb-6">
      <h2 className="mb-3 flex items-center gap-1.5 text-[1.4rem]">{titulo}</h2>
      <div className="grid gap-4 md:grid-cols-2">{children}</div>
    </section>
  )
}

function Dato({ icono: Icono, titulo, tono = 'text-trae-azul', children }) {
  return (
    <div className="flex items-center gap-2.5 border-b border-linea p-3 sm:gap-3 sm:border-b-0">
      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-trae-amarillo-claro sm:size-10"><Icono className="size-4 sm:size-5" /></span>
      <div className="min-w-0">
        <p className={`truncate font-display text-base font-extrabold leading-tight ${tono}`}>{titulo}</p>
        <p className="text-[11px] font-bold leading-tight text-suave">{children}</p>
      </div>
    </div>
  )
}

// Tarjeta de producto: se toca para ver la ficha; la foto se puede arrastrar al carrito.
function TarjetaProducto({ p, comercio, n, onAbrir, onMas, onMenos, onArrastrar }) {
  const arrastre = useArrastrable({
    emoji: emojiProducto(p.nombre, comercio.emoji),
    etiqueta: p.nombre,
    alSoltar: onArrastrar,
    desactivado: !comercio.abierto,
  })
  return (
    <article className={`card group flex gap-3 p-3 transition hover:shadow-elevada ${n ? 'ring-2 ring-trae-verde' : ''}`}>
      <button onClick={onAbrir} className="flex min-w-0 flex-1 flex-col py-1 pl-1 text-left">
        <EtiquetaDescuento producto={p} className="mb-1 self-start" />
        <h3 className="text-lg font-extrabold leading-snug">{p.nombre}</h3>
        {p.descripcion && <p className="mt-0.5 line-clamp-2 text-sm text-suave">{p.descripcion}</p>}
        <Precio producto={p} className="mt-auto pt-2" />
      </button>
      <div className="relative shrink-0 self-start">
        <div {...arrastre} onClick={onAbrir} className="cursor-grab active:cursor-grabbing">
          <FotoProducto producto={p} comercio={comercio} className="size-28 text-6xl transition duration-300 group-hover:scale-[1.03]" />
        </div>
        {comercio.abierto &&
          (n === 0 ? (
            <button
              className="btn-icono absolute -bottom-2 -right-2 size-11 bg-trae-amarillo text-trae-azul shadow-elevada ring-4 ring-white hover:brightness-95"
              onClick={onMas}
              aria-label={`Agregar ${p.nombre}`}
            >
              <Plus className="size-5" strokeWidth={3} />
            </button>
          ) : (
            <div className="absolute inset-x-1 -bottom-3 flex items-center justify-between rounded-full bg-trae-verde p-1 text-white shadow-elevada ring-4 ring-white">
              <button className="btn-icono size-7 bg-white/20" onClick={onMenos} aria-label="Quitar uno">
                <Minus className="size-4" strokeWidth={3} />
              </button>
              <span className="font-black" aria-live="polite">{n}</span>
              <button className="btn-icono size-7 bg-white/20" onClick={onMas} aria-label="Agregar uno">
                <Plus className="size-4" strokeWidth={3} />
              </button>
            </div>
          ))}
      </div>
    </article>
  )
}
