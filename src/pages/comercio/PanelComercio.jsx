import { useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  Bell, ChefHat, ClipboardList, DollarSign, History, LogOut, Package, PackageCheck, Plus, Receipt, Search, Store, Trash2, TrendingUp, X,
} from 'lucide-react'
import {
  cambiarEstado, cerrarSesion, eliminarProducto, guardarComercio, guardarProducto, intentar, registrarComercio, useDB,
} from '../../lib/db'
import { ESTADOS, pesos } from '../../lib/constants'
import { confirmar, toast } from '../../lib/avisos'
import { EtiquetaDescuento, FotoProducto } from '../../components/promo'
import { useAlertaPedidos, useSonido } from '../../lib/alertas'
import { Avatar, FondoNegocio, Interruptor, Vacio, tonoDe } from '../../components/ui'
import {
  FotoEditable, FotoNegocio, AvisoActivarAlertas, BotonSimular, BotonSonido, EncabezadoPanel, avanzarHasta, PanelLayout, PedidoTarjeta, Stat, Tablero, Titulo, useAhora,
} from '../../components/panel'
import Login from '../../components/Login'

export default function PanelComercio() {
  const db = useDB()
  const [params] = useSearchParams()
  const [registrando, setRegistrando] = useState(false)

  if (!db.sesion) {
    return registrando ? (
      <Registro onVolver={() => setRegistrando(false)} />
    ) : (
      <Login titulo="Panel del comercio">
        <p className="text-center text-sm">
          ¿Tu negocio aún no está en TRÁE?{' '}
          <button type="button" className="font-bold underline" onClick={() => setRegistrando(true)}>Regístralo aquí</button>
        </p>
      </Login>
    )
  }

  const esAdmin = db.perfil?.rol === 'admin'

  // El admin puede abrir el panel de cualquier comercio (para cargar productos, etc.)
  if (esAdmin) {
    const comercio = db.comercios.find((c) => c.id === params.get('id'))
    if (!comercio) {
      return (
        <div className="mx-auto max-w-md">
          <h1 className="mb-1 text-2xl font-black">Panel de comercio</h1>
          <p className="mb-4 text-sm text-suave">Como administrador, elige qué negocio quieres gestionar.</p>
          <div className="space-y-2">
            {db.comercios.map((c) => (
              <Link key={c.id} to={`/comercio?id=${c.id}`} className="card flex items-center gap-3 p-3 transition hover:shadow-elevada">
                <Avatar comercio={c} tam="sm" />
                <span className="flex-1 font-extrabold">{c.nombre}</span>
                {!c.activo && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-900">Inactivo</span>}
              </Link>
            ))}
          </div>
        </div>
      )
    }
    return <Panel db={db} comercio={comercio} esAdmin />
  }

  const comercio = db.comercios.find((c) => c.duenoId === db.sesion.user.id)
  if (!comercio) {
    return <Aviso titulo="Esta cuenta no tiene un negocio asociado">Si crees que es un error, escríbele al equipo de TRÁE.</Aviso>
  }
  if (!comercio.activo) {
    return (
      <Aviso titulo={`¡Gracias por registrar ${comercio.nombre}!`}>
        Tu negocio está <b>pendiente de aprobación</b>. El equipo de TRÁE lo revisará pronto. Cuando lo aprueben, aquí podrás cargar tus
        productos y recibir pedidos.
      </Aviso>
    )
  }
  return <Panel db={db} comercio={comercio} />
}

function Aviso({ titulo, children }) {
  return (
    <div className="card mx-auto mt-6 max-w-md space-y-3 p-6">
      <h1 className="text-lg font-black">{titulo}</h1>
      <p className="text-sm text-suave">{children}</p>
      <button className="btn-borde" onClick={cerrarSesion}><LogOut className="size-4" /> Cerrar sesión</button>
    </div>
  )
}

function Registro({ onVolver }) {
  const [f, setF] = useState({ negocio: '', categoria: '', direccion: '', telefono: '', nombre: '', email: '', password: '' })
  const [estado, setEstado] = useState({ enviando: false, error: '', confirmar: false })
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })

  const enviar = async (e) => {
    e.preventDefault()
    setEstado({ enviando: true, error: '', confirmar: false })
    try {
      const conSesion = await registrarComercio({
        email: f.email,
        password: f.password,
        nombre: f.nombre.trim(),
        telefono: f.telefono.trim(),
        comercio: { nombre: f.negocio.trim(), categoria: f.categoria.trim(), direccion: f.direccion.trim(), telefono: f.telefono.trim() },
      })
      setEstado({ enviando: false, error: '', confirmar: !conSesion })
    } catch (err) {
      setEstado({ enviando: false, error: err.message, confirmar: false })
    }
  }

  if (estado.confirmar) {
    return (
      <div className="card mx-auto mt-6 max-w-md space-y-3 p-6">
        <h1 className="text-lg font-black">Revisa tu correo</h1>
        <p className="text-sm">Te enviamos un enlace a <b>{f.email}</b> para confirmar tu cuenta. Después entra aquí con tu correo y contraseña.</p>
        <button className="btn-borde" onClick={onVolver}>Volver a entrar</button>
      </div>
    )
  }

  return (
    <form onSubmit={enviar} className="card mx-auto mt-6 max-w-md space-y-3 p-6">
      <span className="grid size-12 place-items-center rounded-2xl bg-trae-amarillo"><Store className="size-6" /></span>
      <h1 className="text-2xl font-black">Registra tu negocio</h1>
      <p className="text-sm text-suave">Es gratis. El equipo de TRÁE revisa y aprueba cada negocio.</p>
      <p className="pt-2 text-xs font-extrabold text-suave">Tu negocio</p>
      <input className="input" placeholder="Nombre del negocio" required value={f.negocio} onChange={set('negocio')} />
      <input list="lista-categorias" className="input" placeholder="Categoría (elige o escribe)" required value={f.categoria} onChange={set('categoria')} />
      <input className="input" placeholder="Dirección del negocio" required value={f.direccion} onChange={set('direccion')} />
      <input className="input" placeholder="WhatsApp del negocio" inputMode="tel" required value={f.telefono} onChange={set('telefono')} />
      <p className="pt-2 text-xs font-extrabold text-suave">Tu cuenta</p>
      <input className="input" placeholder="Tu nombre" required value={f.nombre} onChange={set('nombre')} autoComplete="name" />
      <input className="input" type="email" placeholder="Correo" required value={f.email} onChange={set('email')} autoComplete="email" />
      <input className="input" type="password" placeholder="Contraseña (mínimo 6 caracteres)" minLength={6} required value={f.password} onChange={set('password')} autoComplete="new-password" />
      {estado.error && <p className="rounded-2xl bg-red-50 px-3 py-2 text-sm font-bold text-red-700">{estado.error}</p>}
      <button className="btn-verde w-full py-3" disabled={estado.enviando}>{estado.enviando ? 'Registrando…' : 'Registrar negocio'}</button>
      <button type="button" className="w-full text-sm font-bold underline" onClick={onVolver}>Ya tengo cuenta</button>
    </form>
  )
}

// ---------- Panel ----------

const COLUMNAS = [
  { id: 'nuevos', titulo: 'Nuevos', estados: ['realizado'], icono: Bell, vacio: 'Sin pedidos nuevos' },
  { id: 'preparando', titulo: 'Preparando', estados: ['aceptado', 'preparando'], icono: ChefHat, vacio: 'Nada en preparación' },
  { id: 'listos', titulo: 'Listos para recoger', corto: 'Listos', estados: ['listo', 'asignado'], icono: PackageCheck, vacio: 'Nada esperando domiciliario' },
]
const EN_CURSO = COLUMNAS.flatMap((c) => c.estados)

// Arrastre en el tablero del negocio
const DESTINO_COMERCIO = { preparando: 'preparando', listos: 'listo' }
const ORDEN_COMERCIO = ['nuevos', 'preparando', 'listos']
const ZONAS_COMERCIO = [{ id: 'cancelar', titulo: 'Rechazar', icono: X, tono: 'bg-red-600' }]
function validarComercio(p, destino) {
  if (destino === 'cancelar') return p.estado === 'realizado' ? null : 'Solo puedes rechazar pedidos nuevos'
  const desde = ORDEN_COMERCIO.findIndex((id) => COLUMNAS.find((c) => c.id === id).estados.includes(p.estado))
  if (ORDEN_COMERCIO.indexOf(destino) < desde) return 'Un pedido no se puede devolver'
  return null
}
const esHoy = (ts) => new Date(ts).toDateString() === new Date().toDateString()

function Panel({ db, comercio, esAdmin }) {
  const [tab, setTab] = useState('pedidos')
  const { activo: sonido } = useSonido()
  const pedidos = db.pedidos.filter((p) => p.comercioId === comercio.id)
  const nuevos = useAlertaPedidos(pedidos, sonido)

  const items = [
    { id: 'pedidos', label: 'Pedidos', icono: ClipboardList, badge: nuevos },
    { id: 'historial', label: 'Historial', icono: History },
    { id: 'productos', label: 'Productos', icono: Package },
    { id: 'ventas', label: 'Ventas', icono: TrendingUp },
    { id: 'perfil', label: 'Mi negocio', icono: Store },
  ]

  const encabezado = (
    <>
      {esAdmin && (
        <p className="mb-3 rounded-2xl bg-trae-amarillo-claro p-2.5 text-xs font-semibold">
          Viendo como administrador · <Link to="/comercio" className="font-bold underline">Cambiar</Link>
        </p>
      )}
      <EncabezadoPanel
        icono={<Avatar comercio={comercio} tam="sm" />}
        titulo={comercio.nombre}
        subtitulo={
          <label className="mt-1 flex cursor-pointer items-center gap-2 font-bold">
            <Interruptor
              activo={comercio.abierto}
              etiqueta="Negocio abierto"
              onChange={(v) => intentar(() => guardarComercio({ id: comercio.id, abierto: v }), v ? 'Negocio abierto' : 'Negocio cerrado')}
            />
            <span className={comercio.abierto ? 'text-trae-verde-oscuro' : 'text-red-600'}>{comercio.abierto ? 'Abierto' : 'Cerrado'}</span>
          </label>
        }
      />
    </>
  )

  return (
    <PanelLayout encabezado={encabezado} items={items} actual={tab} onChange={setTab}>
      {tab === 'pedidos' && <Pedidos db={db} comercio={comercio} pedidos={pedidos} esAdmin={esAdmin} />}
      {tab === 'historial' && <Historial db={db} pedidos={pedidos.filter((p) => !EN_CURSO.includes(p.estado))} />}
      {tab === 'productos' && <Productos db={db} comercio={comercio} />}
      {tab === 'ventas' && <Ventas pedidos={pedidos} comercio={comercio} />}
      {tab === 'perfil' && <Perfil comercio={comercio} />}
    </PanelLayout>
  )
}

function Pedidos({ db, comercio, pedidos, esAdmin }) {
  const ahora = useAhora()
  const hoy = pedidos.filter((p) => esHoy(p.creado) && p.estado !== 'cancelado')
  const estado = (p, e, msg) => intentar(() => cambiarEstado(p.id, e), msg)

  return (
    <>
      <Titulo
        extra={
          <>
            <BotonSimular comercioId={comercio.id} />
            <BotonSonido />
            {!esAdmin && <button className="btn-borde btn-sm" onClick={cerrarSesion} aria-label="Salir"><LogOut className="size-4" /> <span className="hidden sm:inline">Salir</span></button>}
          </>
        }
      >
        Pedidos
      </Titulo>
      <AvisoActivarAlertas />
      {!comercio.abierto && (
        <p className="mb-4 rounded-2xl bg-red-50 p-3 text-sm font-bold text-red-800">Tu negocio está cerrado: los clientes no pueden hacer pedidos.</p>
      )}
      <div className="mb-5 grid grid-cols-2 gap-2 sm:gap-3">
        <Stat titulo="Pedidos hoy" valor={hoy.length} icono={Receipt} />
        <Stat titulo="Ventas hoy" valor={pesos(hoy.reduce((s, p) => s + p.subtotal, 0))} icono={DollarSign} tono="bg-trae-verde-claro" />
      </div>
      <Tablero
        columnas={COLUMNAS}
        pedidos={pedidos}
        zonas={ZONAS_COMERCIO}
        validar={validarComercio}
        onSoltar={async (p, destino) => {
          if (destino === 'cancelar') {
            if (await confirmar('¿Rechazar este pedido?', { detalle: 'El cliente verá que fue cancelado.', aceptar: 'Rechazar', peligro: true })) estado(p, 'cancelado', 'Pedido rechazado')
            return
          }
          const destinoEstado = DESTINO_COMERCIO[destino]
          intentar(() => avanzarHasta(p, destinoEstado, cambiarEstado), `${p.codigo}: ${ESTADOS[destinoEstado].corto}`)
        }}
        render={(p) => (
          <PedidoTarjeta pedido={p} ahora={ahora} limiteMin={5} domiciliario={db.domiciliarios.find((d) => d.id === p.domiciliarioId)}>
            {p.estado === 'realizado' && (
              <>
                <button className="btn-verde flex-1" onClick={() => estado(p, 'aceptado', 'Pedido aceptado')}>Aceptar</button>
                <button
                  className="btn-rojo"
                  onClick={async () =>
                    (await confirmar('¿Rechazar este pedido?', { detalle: 'El cliente verá que fue cancelado.', aceptar: 'Rechazar', peligro: true })) &&
                    estado(p, 'cancelado', 'Pedido rechazado')
                  }
                >
                  Rechazar
                </button>
              </>
            )}
            {p.estado === 'aceptado' && (
              <button className="btn-azul flex-1" onClick={() => estado(p, 'preparando')}><ChefHat className="size-4" /> Empezar a preparar</button>
            )}
            {p.estado === 'preparando' && (
              <button className="btn-verde flex-1" onClick={() => estado(p, 'listo', 'Listo. Avisamos al domiciliario')}>
                <PackageCheck className="size-4" /> Marcar listo
              </button>
            )}
            {['listo', 'asignado'].includes(p.estado) && (
              <p className="w-full rounded-xl bg-fondo px-3 py-2 text-center text-xs font-bold text-suave">
                {p.domiciliarioId ? 'Domiciliario en camino a recogerlo' : 'TRÁE está asignando domiciliario'}
              </p>
            )}
          </PedidoTarjeta>
        )}
      />
    </>
  )
}

function Historial({ db, pedidos }) {
  const ahora = useAhora(60000)
  const [q, setQ] = useState('')
  const t = q.trim().toLowerCase()
  const lista = pedidos.filter((p) => !t || p.codigo.toLowerCase().includes(t) || p.cliente.nombre.toLowerCase().includes(t))

  return (
    <>
      <Titulo>Historial</Titulo>
      <div className="relative mb-4">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-suave" />
        <input className="input pl-12" placeholder="Buscar por código o cliente" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      {!lista.length && <Vacio icono={History} titulo="Sin pedidos">{q ? 'No hay resultados.' : 'Los pedidos terminados aparecerán aquí.'}</Vacio>}
      <div className="grid gap-3 lg:grid-cols-2">
        {lista.map((p) => <PedidoTarjeta key={p.id} pedido={p} ahora={ahora} domiciliario={db.domiciliarios.find((d) => d.id === p.domiciliarioId)} />)}
      </div>
    </>
  )
}

function Productos({ db, comercio }) {
  const productos = db.productos.filter((p) => p.comercioId === comercio.id)
  const vacio = { nombre: '', precio: '', descripcion: '' }
  const [nuevo, setNuevo] = useState(vacio)
  const [q, setQ] = useState('')
  const lista = q ? productos.filter((p) => p.nombre.toLowerCase().includes(q.toLowerCase())) : productos

  const agregar = (e) => {
    e.preventDefault()
    intentar(async () => {
      await guardarProducto({ comercioId: comercio.id, nombre: nuevo.nombre.trim(), precio: Number(nuevo.precio), descripcion: nuevo.descripcion.trim() })
      setNuevo(vacio)
    }, 'Producto agregado')
  }

  return (
    <>
      <Titulo extra={<span className="text-sm font-bold text-suave">{productos.filter((p) => p.activo).length} activos de {productos.length}</span>}>
        Productos
      </Titulo>
      <form onSubmit={agregar} className="card mb-4 grid gap-2 p-4 sm:grid-cols-[2fr_1fr_auto]">
        <p className="font-black sm:col-span-3">Nuevo producto</p>
        <input className="input" placeholder="Nombre (ej: Hamburguesa doble)" required value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} />
        <input className="input" placeholder="Precio" type="number" min="0" step="100" required value={nuevo.precio} onChange={(e) => setNuevo({ ...nuevo, precio: e.target.value })} />
        <button className="btn-verde"><Plus className="size-4" /> Agregar</button>
        <input className="input sm:col-span-3" placeholder="Descripción (opcional)" value={nuevo.descripcion} onChange={(e) => setNuevo({ ...nuevo, descripcion: e.target.value })} />
      </form>

      {productos.length > 6 && (
        <div className="relative mb-3">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-suave" />
          <input className="input pl-12" placeholder="Buscar producto" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      )}

      {!productos.length && <Vacio icono={Package} titulo="Aún no hay productos">Agrega el primero arriba para que los clientes puedan pedir.</Vacio>}
      {lista.length > 0 && (
        <div className="card divide-y divide-linea overflow-hidden">
          {lista.map((p) => (
            <div key={p.id} className={`flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap ${p.activo ? '' : 'bg-fondo'}`}>
              <Interruptor
                activo={p.activo}
                etiqueta={`${p.nombre} disponible`}
                onChange={(v) => intentar(() => guardarProducto({ id: p.id, activo: v }), v ? 'Producto visible' : 'Producto oculto')}
              />
              <FotoEditable producto={p}><FotoProducto producto={p} comercio={comercio} className="size-14 text-2xl" /></FotoEditable>
              <div className="min-w-0 flex-1">
                <p className={`truncate font-bold ${p.activo ? '' : 'text-suave line-through'}`}>{p.nombre}</p>
                {p.descripcion && <p className="truncate text-xs text-suave">{p.descripcion}</p>}
                <EtiquetaDescuento producto={p} className="mt-1" />
              </div>
              <div className="relative" title="Precio anterior: llénalo para mostrar el producto en promoción (tachado)">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-xs font-bold text-suave">Antes</span>
                <input
                  key={'a' + (p.precioAntes ?? '')}
                  className="input w-32 py-2 pl-14 text-sm text-suave"
                  type="number"
                  min="0"
                  step="100"
                  placeholder="—"
                  defaultValue={p.precioAntes ?? ''}
                  aria-label={`Precio anterior de ${p.nombre} (promoción)`}
                  onBlur={(e) => {
                    const v = e.target.value ? Number(e.target.value) : null
                    if (v === (p.precioAntes ?? null)) return
                    if (v !== null && v <= p.precio) return toast('El precio anterior debe ser mayor que el actual', 'error')
                    intentar(() => guardarProducto({ id: p.id, precioAntes: v }), v ? 'Producto en promoción' : 'Promoción quitada')
                  }}
                />
              </div>
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm font-bold text-suave">$</span>
                <input
                  key={p.precio}
                  className="input w-32 py-2 pl-7 font-bold"
                  type="number"
                  min="0"
                  step="100"
                  defaultValue={p.precio}
                  aria-label={`Precio de ${p.nombre}`}
                  onBlur={(e) => Number(e.target.value) !== p.precio && intentar(() => guardarProducto({ id: p.id, precio: Number(e.target.value) }), 'Precio actualizado')}
                />
              </div>
              <button
                className="btn-icono text-red-600 hover:bg-red-50"
                aria-label={`Eliminar ${p.nombre}`}
                onClick={async () =>
                  (await confirmar(`¿Eliminar "${p.nombre}"?`, { detalle: 'Si solo no lo tienes hoy, mejor desactívalo.', aceptar: 'Eliminar', peligro: true })) &&
                  intentar(() => eliminarProducto(p.id), 'Producto eliminado')
                }
              >
                <Trash2 className="size-5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  )
}

function Ventas({ pedidos, comercio }) {
  const [periodo, setPeriodo] = useState('hoy')
  const desde = { hoy: new Date().setHours(0, 0, 0, 0), semana: Date.now() - 7 * 864e5, todo: 0 }[periodo]
  const entregados = pedidos.filter((p) => p.estado === 'entregado' && new Date(p.creado).getTime() >= desde)
  const ventas = entregados.reduce((s, p) => s + p.subtotal, 0)
  const comision = entregados.reduce((s, p) => s + p.comision, 0)

  const conteo = {}
  entregados.forEach((p) => p.items.forEach((i) => {
    conteo[i.nombre] = conteo[i.nombre] || { n: 0, total: 0 }
    conteo[i.nombre].n += i.cantidad
    conteo[i.nombre].total += i.cantidad * i.precio
  }))
  const top = Object.entries(conteo).sort((a, b) => b[1].n - a[1].n).slice(0, 5)

  return (
    <>
      <Titulo
        extra={
          <div className="flex gap-1 rounded-2xl bg-white p-1 shadow-suave">
            {[['hoy', 'Hoy'], ['semana', '7 días'], ['todo', 'Todo']].map(([id, l]) => (
              <button key={id} onClick={() => setPeriodo(id)} className={`rounded-xl px-3 py-1.5 text-sm font-bold ${periodo === id ? 'bg-trae-azul text-white' : 'text-suave'}`}>{l}</button>
            ))}
          </div>
        }
      >
        Ventas
      </Titulo>
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        <Stat titulo="Pedidos entregados" valor={entregados.length} icono={Receipt} />
        <Stat titulo="Ventas en productos" valor={pesos(ventas)} icono={DollarSign} tono="bg-trae-verde-claro" />
        <Stat titulo={`Comisión TRÁE (${comercio.comision}%)`} valor={pesos(comision)} icono={TrendingUp} tono="bg-trae-azul-claro" />
      </div>
      <div className="card p-5">
        <p className="mb-3 font-black">Lo más vendido</p>
        {!top.length && <p className="text-sm text-suave">Aún no hay ventas en este periodo.</p>}
        <ol className="space-y-2">
          {top.map(([nombre, d], i) => (
            <li key={nombre} className="flex items-center gap-3 text-sm">
              <span className="grid size-7 place-items-center rounded-full bg-trae-amarillo-claro text-xs font-black">{i + 1}</span>
              <span className="flex-1 font-bold">{nombre}</span>
              <span className="text-suave">{d.n} uds</span>
              <span className="w-24 text-right font-bold">{pesos(d.total)}</span>
            </li>
          ))}
        </ol>
      </div>
    </>
  )
}

function Perfil({ comercio }) {
  const [f, setF] = useState(comercio)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const guardar = (e) => {
    e.preventDefault()
    const { nombre, categoria, descripcion, emoji, telefono, direccion, nequi, daviplata } = f
    const tMin = Number(f.tiempoMin) || 25
    const tMax = Math.max(tMin, Number(f.tiempoMax) || tMin + 10)
    intentar(() => guardarComercio({
      id: comercio.id, nombre: nombre.trim(), categoria: categoria.trim(), descripcion: descripcion.trim(), emoji, telefono: telefono.trim(),
      direccion: direccion.trim(), tiempoMin: tMin, tiempoMax: tMax, pedidoMinimo: Number(f.pedidoMinimo) || 0,
      nequi: (nequi || '').trim(), daviplata: (daviplata || '').trim(),
    }), 'Datos guardados')
  }
  return (
    <>
      <Titulo>Mi negocio</Titulo>
      <div className="card mb-4 max-w-2xl p-5">
        <FotoNegocio comercio={comercio} vista={<div className={`absolute inset-0 ${tonoDe(comercio.id)}`}><FondoNegocio comercio={comercio} /></div>} />
      </div>
      <form onSubmit={guardar} className="card grid max-w-2xl gap-3 p-5 sm:grid-cols-[auto_1fr]">
        <div>
          <label className="label" htmlFor="emoji">Ícono</label>
          <input id="emoji" className="input w-20 text-center text-2xl" maxLength={4} value={f.emoji} onChange={set('emoji')} />
        </div>
        <div>
          <label className="label" htmlFor="nom">Nombre</label>
          <input id="nom" className="input" required value={f.nombre} onChange={set('nombre')} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="cat">Categoría</label>
          <input list="lista-categorias" id="cat" className="input" required value={f.categoria} onChange={set('categoria')} />
        </div>
        <div className="sm:col-span-2">
          <label className="label" htmlFor="desc">Descripción</label>
          <input id="desc" className="input" value={f.descripcion} onChange={set('descripcion')} placeholder="Lo que te hace especial, en una línea" />
        </div>
        <div className="sm:col-span-2 grid gap-3 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="tel">WhatsApp</label>
            <input id="tel" className="input" inputMode="tel" required value={f.telefono} onChange={set('telefono')} />
          </div>
          <div>
            <label className="label" htmlFor="dir">Dirección</label>
            <input id="dir" className="input" required value={f.direccion} onChange={set('direccion')} />
          </div>
        </div>
        <fieldset className="grid gap-3 rounded-2xl bg-fondo p-4 sm:col-span-2 sm:grid-cols-3">
          <legend className="px-1 text-sm font-black">Entrega</legend>
          <div>
            <label className="label" htmlFor="tmin">Tiempo mínimo (min)</label>
            <input id="tmin" className="input" type="number" min="5" max="240" value={f.tiempoMin ?? 25} onChange={set('tiempoMin')} />
          </div>
          <div>
            <label className="label" htmlFor="tmax">Tiempo máximo (min)</label>
            <input id="tmax" className="input" type="number" min="5" max="240" value={f.tiempoMax ?? 40} onChange={set('tiempoMax')} />
          </div>
          <div>
            <label className="label" htmlFor="pmin">Pedido mínimo ($)</label>
            <input id="pmin" className="input" type="number" min="0" step="1000" value={f.pedidoMinimo ?? 0} onChange={set('pedidoMinimo')} />
          </div>
          <p className="text-xs text-suave sm:col-span-3">El cliente verá "Llega en {f.tiempoMin || 25}–{f.tiempoMax || 40} min". Pon 0 si no tienes pedido mínimo.</p>
        </fieldset>
        <fieldset className="grid gap-3 rounded-2xl bg-fondo p-4 sm:col-span-2 sm:grid-cols-2">
          <legend className="px-1 text-sm font-black">Pagos por transferencia</legend>
          <div>
            <label className="label" htmlFor="nequi">Nequi</label>
            <input id="nequi" className="input" inputMode="tel" placeholder="Déjalo vacío si no recibes" value={f.nequi || ''} onChange={set('nequi')} />
          </div>
          <div>
            <label className="label" htmlFor="davi">Daviplata</label>
            <input id="davi" className="input" inputMode="tel" placeholder="Déjalo vacío si no recibes" value={f.daviplata || ''} onChange={set('daviplata')} />
          </div>
          <p className="text-xs text-suave sm:col-span-2">El cliente solo verá los medios que llenes. El efectivo siempre está disponible.</p>
        </fieldset>
        <p className="text-xs text-suave sm:col-span-2">Comisión acordada con TRÁE: <b>{comercio.comision}%</b> sobre los productos.</p>
        <button className="btn-verde sm:col-span-2">Guardar cambios</button>
      </form>
    </>
  )
}
