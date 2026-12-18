import { useState } from 'react'
import { Link } from 'react-router-dom'
import SelectorDireccion from '../../components/SelectorDireccion'
import { Bike, ChevronRight, Clock, Flame, Package, Search, Store, X, Apple, Wine, Croissant, LayoutGrid, Pill, Sandwich, ShoppingBasket, UtensilsCrossed } from 'lucide-react'
import { useDB } from '../../lib/db'
import { emojiProducto, enPromo, pesos, tiempoTexto, vigente, whatsapp } from '../../lib/constants'
import { Avatar, Franja, IconoCategoria, Interruptor, Vacio, tonoDe } from '../../components/ui'
import { EtiquetaDescuento, FotoProducto, Precio, ProductoMini, PromoCarrusel, VerTodo } from '../../components/promo'
import { LupaVacia } from '../../components/ilustraciones'
import Carrusel from '../../components/Carrusel'

// Icono de cada categoría (mismo set de iconos en toda la app).
const iconoCategoria = (n) => {
  const t = n.toLowerCase()
  return t.includes('restaur') ? UtensilsCrossed : t.includes('pan') ? Croissant : t.includes('rápid') || t.includes('rapid') ? Sandwich
    : t.includes('merc') || t.includes('tienda') ? ShoppingBasket : t.includes('drog') || t.includes('farm') ? Pill
    : t.includes('licor') ? Wine : t.includes('fruta') || t.includes('verdura') ? Apple : Store
}

export default function Home() {
  const db = useDB()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState('Todos')
  const [soloAbiertos, setSoloAbiertos] = useState(false)

  const comercios = db.comercios.filter((c) => c.activo)
  const categorias = [...new Set(comercios.map((c) => c.categoria))]
  const texto = q.trim().toLowerCase()
  const productosDe = (id) => db.productos.filter((p) => p.comercioId === id && p.activo)
  const promos = db.promociones.filter(vigente).filter((p) => !p.comercioId || comercios.some((c) => c.id === p.comercioId))
  const enOferta = db.productos.filter((p) => p.activo && enPromo(p) && comercios.some((c) => c.id === p.comercioId && c.abierto))
  const abiertos = comercios.filter((c) => c.abierto).length
  const tiempos = comercios.filter((c) => c.abierto && c.tiempoMax)
  const tiempoPromedio = tiempos.length ? `~${Math.round(tiempos.reduce((s, c) => s + (c.tiempoMin + c.tiempoMax) / 2, 0) / tiempos.length)} min de entrega` : 'Entrega rápida'

  const lista = comercios
    .filter((c) => cat === 'Todos' || c.categoria === cat)
    .filter((c) => !soloAbiertos || c.abierto)
    .filter((c) => !texto || c.nombre.toLowerCase().includes(texto) || c.categoria.toLowerCase().includes(texto) || productosDe(c.id).some((p) => p.nombre.toLowerCase().includes(texto)))
    .sort((a, b) => Number(b.abierto) - Number(a.abierto))

  const productosEncontrados = texto.length >= 3
    ? db.productos.filter((p) => p.activo && p.nombre.toLowerCase().includes(texto) && comercios.some((c) => c.id === p.comercioId)).slice(0, 6)
    : []

  return (
    <>
      {/* Portada */}
      {/* Portada sobria: franja plana y el buscador montado sobre su borde */}
      <Franja className="!mb-0 overflow-hidden bg-trae-amarillo pb-14 pt-5 sm:pb-16 sm:pt-8">
        {/* Círculos suaves de fondo */}
        <span aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-80 rounded-full bg-white/20" />
        <span aria-hidden className="pointer-events-none absolute -bottom-40 right-1/4 hidden size-96 rounded-full bg-trae-amarillo-oscuro/25 md:block" />

        <div className="relative grid items-center gap-6 md:grid-cols-[1fr_auto]">
          <div>
            <img src={`${import.meta.env.BASE_URL}logo-marca.svg`} alt="TRÁE" className="-ml-2 mb-5 h-20 w-auto drop-shadow-[0_3px_0_rgb(19_133_58/0.25)] sm:mb-7 sm:h-28 lg:h-36" />
            <div className="mb-5 max-w-sm md:hidden"><SelectorDireccion ciudad={db.config.ciudad} variante="portada" /></div>
            <h1 className="mt-1 max-w-2xl text-[2rem] leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">¿Qué necesitas hoy?</h1>
            <p className="mt-2 text-sm font-semibold text-trae-azul/70 sm:text-lg">Los negocios de {db.config.ciudad}, hasta tu puerta.</p>
          </div>

          {/* Escritorio: vista del servicio en tarjetas flotantes */}
          <div className="relative hidden h-64 w-[22rem] md:block lg:w-[25rem]" aria-hidden>
            <div className="absolute right-0 top-6 w-[19rem] rounded-3xl bg-white p-5 shadow-elevada">
              <div className="flex items-center gap-3">
                <span className="grid size-11 place-items-center rounded-2xl bg-trae-verde-claro text-trae-verde-oscuro"><Bike className="size-5" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-suave">Tu pedido</p>
                  <p className="font-extrabold">En camino</p>
                </div>
                <span className="font-display text-xl font-extrabold text-trae-verde-oscuro">12 min</span>
              </div>
              <div className="mt-4 h-2 rounded-full bg-fondo"><div className="h-full w-3/4 rounded-full bg-trae-verde" /></div>
              <div className="mt-2 flex justify-between text-[11px] font-semibold text-suave"><span>Preparado</span><span>En camino</span><span>Entregado</span></div>
            </div>
            <span className="absolute left-0 top-0 flex items-center gap-2 rounded-2xl bg-trae-azul px-3.5 py-2 text-sm font-extrabold text-white shadow-elevada">
              <Clock className="size-4 text-trae-amarillo" /> {tiempoPromedio}
            </span>
            <span className="absolute bottom-6 left-6 flex items-center gap-2 rounded-2xl bg-white px-3.5 py-2 text-sm font-extrabold shadow-elevada">
              <span className="size-2.5 rounded-full bg-trae-verde" /> {abiertos} negocios abiertos
            </span>
          </div>
        </div>
      </Franja>

      <div className="relative z-10 -mt-7 mb-6">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-suave" />
          <input
            className="input border-transparent py-4 pl-12 pr-11 text-base shadow-elevada"
            placeholder="Busca negocios o productos"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            aria-label="Buscar negocios o productos"
          />
          {q && (
            <button className="btn-icono absolute right-1.5 top-1/2 size-9 -translate-y-1/2 text-suave hover:bg-fondo" onClick={() => setQ('')} aria-label="Borrar búsqueda">
              <X className="size-4" />
            </button>
          )}
        </div>
        <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-xs font-bold text-suave">
          <span className="flex items-center gap-1.5"><Bike className="size-3.5 text-trae-verde" /> Domicilio {pesos(db.config.tarifaDomicilio)}</span>
          <span className="flex items-center gap-1.5 md:hidden"><span className="size-2 rounded-full bg-trae-verde" /> {abiertos} negocios abiertos</span>
        </p>
      </div>

      {/* Categorías como íconos de app */}
      {!texto && categorias.length > 1 && (
        <Carrusel className="-mx-4 mb-6 gap-3 px-4 pb-1 pt-1.5">
          <Categoria icono={LayoutGrid} label="Todo" activo={cat === 'Todos'} onClick={() => setCat('Todos')} />
          {categorias.map((c) => (
            <Categoria key={c} icono={iconoCategoria(c)} label={c} activo={cat === c} onClick={() => setCat(cat === c ? 'Todos' : c)} />
          ))}
        </Carrusel>
      )}

      {!texto && cat === 'Todos' && (
        <>
          {promos.length > 0 && (
            <section className="mb-7">
              <EncabezadoSeccion titulo="Promociones" sub="Ofertas vigentes de los negocios aliados" extra={<VerTodo to="/promos" />} />
              <PromoCarrusel promos={promos} comercios={comercios} />
            </section>
          )}

          {enOferta.length > 0 && (
            <section className="mb-7">
              <EncabezadoSeccion titulo={<>En promoción <Flame className="size-5 text-red-600" /></>} sub="Precios especiales por tiempo limitado" extra={<VerTodo to="/promos" />} />
              <Carrusel className="-mx-4 gap-3 px-4 pb-3 pt-1">
                {enOferta.map((p) => (
                  <ProductoMini key={p.id} producto={p} comercio={comercios.find((c) => c.id === p.comercioId)} />
                ))}
              </Carrusel>
            </section>
          )}
        </>
      )}

      {/* Productos encontrados */}
      {productosEncontrados.length > 0 && (
        <section className="mb-7">
          <EncabezadoSeccion titulo="Productos" />
          <div className="grid gap-2 sm:grid-cols-2">
            {productosEncontrados.map((p) => {
              const c = comercios.find((x) => x.id === p.comercioId)
              return (
                <Link key={p.id} to={`/c/${c.id}?p=${p.id}`} className="card flex items-center gap-3 p-2.5 transition hover:shadow-elevada">
                  <FotoProducto producto={p} comercio={c} className="size-16 text-3xl" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-extrabold">{p.nombre}</p>
                    <p className="truncate text-xs font-semibold text-suave">{c.emoji} {c.nombre}</p>
                    <Precio producto={p} className="text-sm" />
                  </div>
                  <EtiquetaDescuento producto={p} />
                </Link>
              )
            })}
          </div>
        </section>
      )}

      {/* Negocios */}
      <EncabezadoSeccion
        titulo={texto ? 'Negocios' : cat === 'Todos' ? `Negocios de ${db.config.ciudad}` : cat}
        sub={texto ? null : 'Pide a los de siempre, sin salir de casa'}
        extra={
          <label className="flex cursor-pointer items-center gap-2 text-xs font-extrabold text-suave">
            Abiertos
            <Interruptor activo={soloAbiertos} etiqueta="Solo negocios abiertos" onChange={setSoloAbiertos} />
          </label>
        }
      />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {lista.map((c, i) => (
          <TarjetaNegocio
            key={c.id}
            comercio={c}
            productos={productosDe(c.id)}
            promo={promos.some((p) => p.comercioId === c.id) || productosDe(c.id).some(enPromo)}
            tarifa={db.config.tarifaDomicilio}
            retraso={i * 50}
          />
        ))}
      </div>

      {!lista.length && (
        <Vacio ilustracion={<LupaVacia />} titulo="No encontramos eso por aquí">
          Prueba con otra palabra o quita los filtros. ¡Seguro alguien en {db.config.ciudad} lo tiene!
        </Vacio>
      )}

      <section className="mt-10 grid gap-3 sm:grid-cols-2">
        <Link to="/comercio" className="card group flex items-center gap-3 overflow-hidden p-4 transition hover:shadow-elevada">
          <span className="grid size-12 place-items-center rounded-2xl bg-trae-azul text-trae-amarillo transition group-hover:-rotate-6"><Store className="size-6" /></span>
          <div className="flex-1">
            <p className="font-display text-lg font-extrabold leading-tight">¿Tienes un negocio?</p>
            <p className="text-sm text-suave">Vende más con TRÁE, sin pagar una app propia.</p>
          </div>
          <ChevronRight className="size-5 text-suave transition group-hover:translate-x-1" />
        </Link>
        <a href={whatsapp(db.config.whatsappTrae, 'Hola, quiero trabajar como domiciliario con TRÁE')} target="_blank" rel="noreferrer" className="card group flex items-center gap-3 p-4 transition hover:shadow-elevada">
          <span className="grid size-12 place-items-center rounded-2xl bg-trae-verde text-white transition group-hover:rotate-6"><Bike className="size-6" /></span>
          <div className="flex-1">
            <p className="font-display text-lg font-extrabold leading-tight">¿Tienes moto?</p>
            <p className="text-sm text-suave">Genera ingresos haciendo domicilios con TRÁE.</p>
          </div>
          <ChevronRight className="size-5 text-suave transition group-hover:translate-x-1" />
        </a>
      </section>

      <Pie ciudad={db.config.ciudad} />
    </>
  )
}

export function Pie({ ciudad }) {
  const enlace = 'rounded-full px-3 py-2 transition hover:bg-white hover:text-trae-azul'
  return (
    <footer className="mt-14 border-t border-linea pt-8 pb-4 text-center">
      <img src={`${import.meta.env.BASE_URL}logo-marca.svg`} alt="TRÁE" className="mx-auto h-8 w-auto" />
      <p className="mx-auto mt-2 max-w-xs text-sm font-semibold text-suave">Todo el comercio de {ciudad}, hasta tu puerta.</p>
      <nav className="mt-4 flex flex-wrap justify-center gap-1 text-sm font-bold text-suave">
        <Link to="/comercio" className={enlace}>Tengo un negocio</Link>
        <Link to="/promos" className={enlace}>Promociones</Link>
        <Link to="/privacidad" className={enlace}>Privacidad y términos</Link>
      </nav>
      <p className="mt-3 text-xs text-suave/80">© {new Date().getFullYear()} TRÁE</p>
    </footer>
  )
}

function EncabezadoSeccion({ titulo, sub, extra }) {
  return (
    <div className="mb-3 flex items-end justify-between gap-3">
      <div className="min-w-0">
        <h2 className="flex items-center gap-1.5 text-[1.4rem] leading-tight">{titulo}</h2>
        {sub && <p className="text-xs font-bold text-suave">{sub}</p>}
      </div>
      {extra && <div className="shrink-0 pb-0.5">{extra}</div>}
    </div>
  )
}

function Categoria({ icono: Icono, label, activo, onClick }) {
  return (
    <button onClick={onClick} aria-pressed={activo} className="group flex w-[4.6rem] shrink-0 flex-col items-center gap-1.5">
      <span
        className={`grid size-16 place-items-center rounded-[1.25rem] border transition duration-200 group-active:scale-95 ${
          activo ? 'border-trae-azul bg-trae-azul text-trae-amarillo shadow-elevada' : 'border-linea bg-white text-trae-azul group-hover:border-trae-azul/30'
        }`}
      >
        <Icono className="size-7" strokeWidth={2} />
      </span>
      <span className={`line-clamp-2 text-center text-xs leading-tight ${activo ? 'font-extrabold text-trae-azul' : 'font-semibold text-suave'}`}>{label}</span>
    </button>
  )
}

// Tarjeta de negocio: portada de color con sus productos, avatar superpuesto y datos clave.
function TarjetaNegocio({ comercio: c, productos, promo, tarifa, retraso }) {
  const muestras = [...new Set(productos.map((p) => emojiProducto(p.nombre, c.emoji)))].slice(0, 3)
  return (
    <Link
      to={`/c/${c.id}`}
      style={{ animationDelay: `${retraso}ms` }}
      className={`card group block animate-entrar overflow-hidden transition duration-300 hover:-translate-y-1 hover:shadow-elevada ${c.abierto ? '' : 'grayscale-[60%]'}`}
    >
      <div className={`relative h-28 overflow-hidden ${tonoDe(c.id)}`}>
        <span className="pointer-events-none absolute -left-6 -top-8 size-28 rounded-full bg-white/35" />
        <span className="pointer-events-none absolute -bottom-10 right-20 size-24 rounded-full bg-white/25" />
        <div className="absolute bottom-2 right-3 flex items-end gap-1">
          {muestras.map((e, i) => (
            <span
              key={e}
              className="drop-shadow-sm transition duration-300 group-hover:-translate-y-1.5"
              style={{ fontSize: i === 0 ? '3.2rem' : '2.3rem', transform: `rotate(${[-8, 10, -4][i]}deg)`, transitionDelay: `${i * 50}ms` }}
            >
              {e}
            </span>
          ))}
        </div>
        <div className="absolute left-3 top-3 flex gap-1.5">
          {promo && <span className="chip -rotate-3 bg-red-600 px-2.5 py-1 text-[11px] text-white shadow-suave"><Flame className="size-3" /> Promo</span>}
          {!c.abierto && <span className="chip rotate-2 bg-trae-azul px-2.5 py-1 text-[11px] text-white">Cerrado</span>}
        </div>
      </div>

      <div className="relative px-4 pb-4">
        <div className="-mt-8 mb-2 inline-block rounded-2xl bg-white p-1 shadow-suave transition duration-300 group-hover:-rotate-3">
          <Avatar comercio={c} tam="sm" />
        </div>
        <h3 className="truncate text-xl font-extrabold leading-tight">{c.nombre}</h3>
        <p className="truncate text-sm text-suave">{c.descripcion || c.categoria}</p>
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 whitespace-nowrap border-t border-dashed border-linea pt-3 text-xs font-bold text-suave [&_svg]:shrink-0">
          <span className={`flex items-center gap-1 ${c.abierto ? 'text-trae-verde-oscuro' : 'text-red-600'}`}>
            <span className={`size-2 rounded-full ${c.abierto ? 'animate-pulse bg-trae-verde' : 'bg-red-500'}`} />
            {c.abierto ? 'Abierto' : 'Cerrado'}
          </span>
          <span className="flex items-center gap-1"><Bike className="size-3.5" /> {pesos(tarifa)}</span>
          {c.tiempoMin ? <span className="flex items-center gap-1"><Clock className="size-3.5" /> {tiempoTexto(c)}</span> : <span className="flex items-center gap-1"><Package className="size-3.5" /> {productos.length}</span>}
          <span className="ml-auto flex min-w-0 items-center gap-1 text-trae-azul">
            <IconoCategoria nombre={c.categoria} className="size-3.5" /> <span className="truncate">{c.categoria}</span>
          </span>
        </div>
      </div>
    </Link>
  )
}
