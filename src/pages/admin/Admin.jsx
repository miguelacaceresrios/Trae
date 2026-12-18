import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bell, Bike, ChefHat, CircleCheck, X, DollarSign, History, KeyRound, LayoutDashboard, LogOut, MessageCircle, Package, PackageCheck, Plus, Receipt, Search,
  Megaphone, Settings, ShieldCheck, Store, TrendingUp, Truck,
} from 'lucide-react'
import AdminPromos from './AdminPromos'
import {
  asignarDomiciliario, cambiarEstado, cerrarSesion, guardarComercio, guardarConfig, guardarDomiciliario, intentar, restablecerClave, useDB,
} from '../../lib/db'
import { ACCION, ACTIVOS, ESTADOS, enlaceMapa, pesos, siguienteEstado, whatsapp } from '../../lib/constants'
import { confirmar, toast } from '../../lib/avisos'
import { useAlertaPedidos, useSonido } from '../../lib/alertas'
import { Avatar, Interruptor, Vacio } from '../../components/ui'
import {
  AvisoActivarAlertas, BotonSimular, BotonSonido, EncabezadoPanel, avanzarHasta, PanelLayout, PedidoTarjeta, Stat, Tablero, Titulo, useAhora,
} from '../../components/panel'
import Login from '../../components/Login'

const COLUMNAS = [
  { id: 'nuevos', titulo: 'Nuevos', estados: ['realizado'], icono: Bell, vacio: 'Sin pedidos nuevos' },
  { id: 'cocina', titulo: 'En preparación', corto: 'Cocina', estados: ['aceptado', 'preparando'], icono: ChefHat, vacio: 'Nada en preparación' },
  { id: 'listos', titulo: 'Listos · asignar', corto: 'Listos', estados: ['listo', 'asignado'], icono: PackageCheck, vacio: 'Nada por recoger' },
  { id: 'ruta', titulo: 'En ruta', estados: ['recogido', 'en_camino'], icono: Truck, vacio: 'Nadie en ruta' },
]
const esHoy = (ts) => new Date(ts).toDateString() === new Date().toDateString()

// Arrastre en el tablero: a qué estado lleva cada columna o zona.
const DESTINO_ADMIN = { cocina: 'aceptado', listos: 'listo', ruta: 'recogido', entregado: 'entregado', cancelar: 'cancelado' }
const ORDEN_ADMIN = ['nuevos', 'cocina', 'listos', 'ruta', 'entregado']
const ZONAS_ADMIN = [
  { id: 'entregado', titulo: 'Entregado', icono: CircleCheck, tono: 'bg-trae-verde' },
  { id: 'cancelar', titulo: 'Cancelar', icono: X, tono: 'bg-red-600' },
]
const columnaDe = (p) => COLUMNAS.find((c) => c.estados.includes(p.estado))?.id
function validarAdmin(p, destino) {
  if (destino === 'cancelar') return null
  if (ORDEN_ADMIN.indexOf(destino) < ORDEN_ADMIN.indexOf(columnaDe(p))) return 'Un pedido no se puede devolver'
  if (['ruta', 'entregado'].includes(destino) && !p.domiciliarioId) return 'Primero asigna un domiciliario'
  return null
}
async function soltarAdmin(p, destino) {
  if (destino === 'cancelar') {
    if (await confirmar(`¿Cancelar ${p.codigo}?`, { aceptar: 'Sí, cancelar', peligro: true })) intentar(() => cambiarEstado(p.id, 'cancelado'), 'Pedido cancelado')
    return
  }
  const estado = DESTINO_ADMIN[destino]
  intentar(() => avanzarHasta(p, estado, cambiarEstado), `${p.codigo}: ${ESTADOS[estado].corto}`)
}

export default function Admin() {
  const db = useDB()
  if (!db.sesion) return <Login titulo="Administración TRÁE" />
  if (db.perfil?.rol !== 'admin') {
    return (
      <div className="card mx-auto mt-6 max-w-md space-y-3 p-6">
        <h1 className="text-lg font-black">Esta cuenta no es de administrador</h1>
        <button className="btn-borde" onClick={cerrarSesion}><LogOut className="size-4" /> Cerrar sesión</button>
      </div>
    )
  }
  return <PanelAdmin db={db} />
}

function PanelAdmin({ db }) {
  const [tab, setTab] = useState('tablero')
  const { activo: sonido } = useSonido()
  const nuevos = useAlertaPedidos(db.pedidos, sonido)
  const activos = db.pedidos.filter((p) => ACTIVOS.includes(p.estado)).length
  const pendientes = db.comercios.filter((c) => !c.activo && c.duenoId).length

  const items = [
    { id: 'tablero', label: 'Tablero', icono: LayoutDashboard, badge: nuevos || activos },
    { id: 'historial', label: 'Historial', icono: History },
    { id: 'resumen', label: 'Resumen', icono: TrendingUp },
    { id: 'comercios', label: 'Comercios', icono: Store, badge: pendientes },
    { id: 'promos', label: 'Promociones', icono: Megaphone },
    { id: 'domiciliarios', label: 'Domiciliarios', icono: Bike },
    { id: 'ajustes', label: 'Ajustes', icono: Settings },
  ]
  const encabezado = (
    <EncabezadoPanel
      icono={<span className="grid size-11 place-items-center rounded-2xl bg-trae-azul text-trae-amarillo"><ShieldCheck className="size-6" /></span>}
      titulo="Administración"
      subtitulo={`TRÁE · ${db.config.ciudad}`}
    />
  )

  return (
    <PanelLayout encabezado={encabezado} items={items} actual={tab} onChange={setTab}>
      {tab === 'tablero' && <TableroAdmin db={db} />}
      {tab === 'historial' && <Historial db={db} />}
      {tab === 'resumen' && <Resumen db={db} />}
      {tab === 'comercios' && <Comercios db={db} />}
      {tab === 'promos' && <AdminPromos db={db} />}
      {tab === 'domiciliarios' && <Domiciliarios db={db} />}
      {tab === 'ajustes' && <Ajustes db={db} />}
    </PanelLayout>
  )
}

function TableroAdmin({ db }) {
  const ahora = useAhora()
  const hoy = db.pedidos.filter((p) => esHoy(p.creado) && p.estado !== 'cancelado')
  const entregadosHoy = hoy.filter((p) => p.estado === 'entregado')
  const enCurso = db.pedidos.filter((p) => ACTIVOS.includes(p.estado)).length

  return (
    <>
      <Titulo
        extra={
          <>
            <BotonSimular />
            <BotonSonido />
            <button className="btn-borde btn-sm" onClick={cerrarSesion} aria-label="Salir"><LogOut className="size-4" /> <span className="hidden sm:inline">Salir</span></button>
          </>
        }
      >
        Tablero de pedidos
      </Titulo>
      <AvisoActivarAlertas />
      <div className="mb-5 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        <Stat titulo="Pedidos hoy" valor={hoy.length} icono={Receipt} />
        <Stat titulo="En curso" valor={enCurso} icono={Truck} tono="bg-trae-azul-claro" />
        <Stat titulo="Ventas entregadas hoy" valor={pesos(entregadosHoy.reduce((s, p) => s + p.subtotal, 0))} icono={DollarSign} tono="bg-trae-verde-claro" />
        <Stat titulo="Comisión TRÁE hoy" valor={pesos(entregadosHoy.reduce((s, p) => s + p.comision, 0))} icono={TrendingUp} tono="bg-[#f1eafc]" />
      </div>
      <Tablero
        columnas={COLUMNAS}
        pedidos={db.pedidos}
        render={(p) => <TarjetaAdmin db={db} pedido={p} ahora={ahora} />}
        zonas={ZONAS_ADMIN}
        validar={validarAdmin}
        onSoltar={soltarAdmin}
      />
    </>
  )
}

function TarjetaAdmin({ db, pedido: p, ahora }) {
  const comercio = db.comercios.find((c) => c.id === p.comercioId)
  const dom = db.domiciliarios.find((d) => d.id === p.domiciliarioId)
  const sig = siguienteEstado(p.estado)
  const activo = ACTIVOS.includes(p.estado)
  const puedeAsignar = activo && !['recogido', 'en_camino'].includes(p.estado)
  const bloqueado = ['asignado', 'recogido', 'en_camino', 'entregado'].includes(sig) && !dom
  const disponibles = db.domiciliarios.filter((d) => d.activo)

  const msgDom =
    `🛵 Domicilio TRÁE *${p.codigo}*\n` +
    `Recoger en: ${comercio?.nombre} — ${comercio?.direccion}\n` +
    `Entregar a: ${p.cliente.nombre} (${p.cliente.telefono})\n` +
    `Dirección: ${p.direccion}${p.referencia ? ` (${p.referencia})` : ''}\n` +
    (enlaceMapa(p.ubicacion) ? `Ubicación: ${enlaceMapa(p.ubicacion)}\n` : '') +
    `Cobrar: ${pesos(p.total)} — ${p.pago}`

  const extra = (
    <div className="flex flex-wrap gap-2 pt-1">
      <a className="btn-suave btn-sm !bg-trae-verde-claro !text-trae-verde-oscuro" href={whatsapp(p.cliente.telefono, `Hola ${p.cliente.nombre}, te escribimos de TRÁE por tu pedido ${p.codigo}.`)} target="_blank" rel="noreferrer">
        <MessageCircle className="size-4" /> Cliente
      </a>
      {comercio && (
        <a className="btn-suave btn-sm !bg-trae-verde-claro !text-trae-verde-oscuro" href={whatsapp(comercio.telefono, `Hola, te escribimos de TRÁE por el pedido ${p.codigo}.`)} target="_blank" rel="noreferrer">
          <MessageCircle className="size-4" /> Comercio
        </a>
      )}
      {activo && (
        <button
          className="btn-rojo btn-sm"
          onClick={async () => (await confirmar(`¿Cancelar ${p.codigo}?`, { aceptar: 'Sí, cancelar', peligro: true })) && intentar(() => cambiarEstado(p.id, 'cancelado'), 'Pedido cancelado')}
        >
          Cancelar pedido
        </button>
      )}
    </div>
  )

  return (
    <PedidoTarjeta pedido={p} comercio={comercio} domiciliario={dom} ahora={ahora} mostrarComision extra={extra}>
      {puedeAsignar && (
        <select
          className={`input py-2 text-sm font-bold ${dom ? 'border-trae-verde bg-trae-verde-claro' : p.estado === 'listo' ? 'border-red-300' : ''}`}
          value={p.domiciliarioId || ''}
          onChange={(e) => intentar(() => asignarDomiciliario(p.id, e.target.value), e.target.value ? 'Domiciliario asignado' : undefined)}
          aria-label="Asignar domiciliario"
        >
          <option value="">Asignar domiciliario…</option>
          {disponibles.map((d) => (
            <option key={d.id} value={d.id}>{d.nombre}{d.disponible ? '' : ' (no disponible)'}</option>
          ))}
        </select>
      )}
      {activo && sig && (
        <button className="btn-verde flex-1 py-2 text-sm" disabled={bloqueado} onClick={() => intentar(() => cambiarEstado(p.id, sig))}>
          {bloqueado ? 'Asigna un domiciliario' : ACCION[sig]}
        </button>
      )}
      {dom && activo && (
        <a className="btn-borde px-3 py-2 text-sm" href={whatsapp(dom.telefono, msgDom)} target="_blank" rel="noreferrer" title="Enviar datos al domiciliario">
          <MessageCircle className="size-4" /> {dom.nombre.split(' ')[0]}
        </a>
      )}
    </PedidoTarjeta>
  )
}

function Historial({ db }) {
  const ahora = useAhora(60000)
  const [filtro, setFiltro] = useState('todos')
  const [q, setQ] = useState('')
  const t = q.trim().toLowerCase()
  const lista = db.pedidos
    .filter((p) => filtro === 'todos' || p.estado === filtro)
    .filter((p) => !t || p.codigo.toLowerCase().includes(t) || p.cliente.nombre.toLowerCase().includes(t) || p.cliente.telefono.includes(t))

  return (
    <>
      <Titulo>Historial de pedidos</Titulo>
      <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_14rem]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-suave" />
          <input className="input pl-12" placeholder="Código, cliente o teléfono" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <select className="input" value={filtro} onChange={(e) => setFiltro(e.target.value)} aria-label="Filtrar por estado">
          <option value="todos">Todos los estados</option>
          {Object.entries(ESTADOS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
      </div>
      {!lista.length && <Vacio icono={History} titulo="Sin resultados" />}
      <div className="grid gap-3 lg:grid-cols-2">
        {lista.map((p) => <TarjetaAdmin key={p.id} db={db} pedido={p} ahora={ahora} />)}
      </div>
    </>
  )
}

function Resumen({ db }) {
  const [periodo, setPeriodo] = useState('hoy')
  const desde = { hoy: new Date().setHours(0, 0, 0, 0), semana: Date.now() - 7 * 864e5, todo: 0 }[periodo]
  const entregados = db.pedidos.filter((p) => p.estado === 'entregado' && new Date(p.creado).getTime() >= desde)
  const cancelados = db.pedidos.filter((p) => p.estado === 'cancelado' && new Date(p.creado).getTime() >= desde).length
  const suma = (arr, k) => arr.reduce((s, p) => s + p[k], 0)

  const porComercio = db.comercios
    .map((c) => {
      const ps = entregados.filter((p) => p.comercioId === c.id)
      return { c, n: ps.length, ventas: suma(ps, 'subtotal'), comision: suma(ps, 'comision') }
    })
    .sort((a, b) => b.ventas - a.ventas)
  const porDom = db.domiciliarios
    .map((d) => {
      const ps = entregados.filter((p) => p.domiciliarioId === d.id)
      return { d, n: ps.length, total: suma(ps, 'domicilio') }
    })
    .sort((a, b) => b.n - a.n)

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
        Resumen
      </Titulo>
      <div className="mb-5 grid grid-cols-2 gap-2 sm:gap-3 lg:grid-cols-4">
        <Stat titulo="Entregados" valor={entregados.length} icono={Receipt} />
        <Stat titulo="Ventas de comercios" valor={pesos(suma(entregados, 'subtotal'))} icono={DollarSign} tono="bg-trae-verde-claro" />
        <Stat titulo="Domicilios" valor={pesos(suma(entregados, 'domicilio'))} icono={Bike} tono="bg-trae-azul-claro" />
        <Stat titulo="Comisiones TRÁE" valor={pesos(suma(entregados, 'comision'))} icono={TrendingUp} tono="bg-[#f1eafc]" />
      </div>
      {cancelados > 0 && <p className="mb-4 text-sm font-semibold text-suave">{cancelados} pedido(s) cancelado(s) en este periodo.</p>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Tabla titulo="Por comercio" cols={['Comercio', 'Pedidos', 'Ventas', 'Comisión']} filas={porComercio.map(({ c, n, ventas, comision }) => [c.nombre, n, pesos(ventas), pesos(comision)])} />
        <Tabla titulo="Por domiciliario" cols={['Domiciliario', 'Entregas', 'Domicilios']} filas={porDom.map(({ d, n, total }) => [d.nombre, n, pesos(total)])} />
      </div>
      <p className="mt-3 text-xs text-suave">Calculado sobre los últimos 300 pedidos.</p>
    </>
  )
}

function Tabla({ titulo, cols, filas }) {
  return (
    <div className="card overflow-x-auto p-5">
      <h3 className="mb-3 font-black">{titulo}</h3>
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-suave">
            {cols.map((c, i) => <th key={c} className={`pb-2 font-extrabold ${i ? 'text-right' : ''}`}>{c}</th>)}
          </tr>
        </thead>
        <tbody>
          {filas.map((f, i) => (
            <tr key={i} className="border-t border-linea">
              {f.map((v, j) => <td key={j} className={`py-2 ${j ? 'text-right font-semibold' : 'font-bold'}`}>{v}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Comercios({ db }) {
  const vacio = { nombre: '', categoria: '', emoji: '🏪', descripcion: '', telefono: '', direccion: '', comision: 8 }
  const [nuevo, setNuevo] = useState(vacio)
  const [abierto, setAbierto] = useState(false)
  const set = (k) => (e) => setNuevo({ ...nuevo, [k]: e.target.value })
  const ordenados = [...db.comercios].sort((a, b) => Number(a.activo) - Number(b.activo) || a.nombre.localeCompare(b.nombre))

  return (
    <>
      <Titulo extra={<button className="btn-verde py-2 text-sm" onClick={() => setAbierto(!abierto)}><Plus className="size-4" /> Agregar comercio</button>}>
        Comercios
      </Titulo>

      {abierto && (
        <form
          className="card mb-4 grid animate-entrar gap-2 p-5 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault()
            intentar(async () => {
              await guardarComercio({ ...nuevo, comision: Number(nuevo.comision) })
              setNuevo(vacio)
              setAbierto(false)
            }, 'Comercio creado')
          }}
        >
          <p className="font-black sm:col-span-2">Nuevo comercio (sin cuenta propia)</p>
          <p className="-mt-1 text-xs text-suave sm:col-span-2">Para negocios que tú administras. Si el dueño quiere manejar su panel, que se registre en /comercio.</p>
          <input className="input" placeholder="Nombre" required value={nuevo.nombre} onChange={set('nombre')} />
          <input list="lista-categorias" className="input" placeholder="Categoría (elige o escribe)" required value={nuevo.categoria} onChange={set('categoria')} />
          <input className="input" placeholder="Descripción" value={nuevo.descripcion} onChange={set('descripcion')} />
          <input className="input" placeholder="Emoji / ícono" value={nuevo.emoji} onChange={set('emoji')} />
          <input className="input" placeholder="WhatsApp" inputMode="tel" required value={nuevo.telefono} onChange={set('telefono')} />
          <input className="input" placeholder="Dirección" required value={nuevo.direccion} onChange={set('direccion')} />
          <label className="text-sm font-bold">Comisión %<input className="input mt-1" type="number" min="0" max="100" value={nuevo.comision} onChange={set('comision')} /></label>
          <button className="btn-verde self-end">Crear comercio</button>
        </form>
      )}

      <div className="space-y-2">
        {ordenados.map((c) => {
          const nProd = db.productos.filter((p) => p.comercioId === c.id).length
          return (
            <div key={c.id} className={`card flex flex-wrap items-center gap-3 p-3 ${c.activo ? '' : 'ring-2 ring-amber-300'}`}>
              <Avatar comercio={c} tam="sm" />
              <div className="min-w-48 flex-1">
                <p className="font-extrabold">
                  {c.nombre}
                  {!c.activo && <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">{c.duenoId ? 'Por aprobar' : 'Bloqueado'}</span>}
                </p>
                <p className="text-xs text-suave">{c.categoria} · {nProd} productos · {c.telefono}</p>
              </div>
              <label className="flex items-center gap-1 text-sm font-bold">
                <input
                  key={c.comision}
                  className="input w-16 px-2 py-2 text-center"
                  type="number"
                  min="0"
                  max="100"
                  defaultValue={c.comision}
                  aria-label={`Comisión de ${c.nombre}`}
                  onBlur={(e) => Number(e.target.value) !== c.comision && intentar(() => guardarComercio({ id: c.id, comision: Number(e.target.value) }), 'Comisión actualizada')}
                />
                %
              </label>
              <Link to={`/comercio?id=${c.id}`} className="btn-borde px-3 py-2 text-sm"><Package className="size-4" /> Gestionar</Link>
              {c.duenoId && (
                <button className="btn-borde px-3 py-2 text-sm" onClick={() => nuevaClave(c)}>
                  <KeyRound className="size-4" /> Clave
                </button>
              )}
              {c.activo ? (
                <button className="btn-rojo px-3 py-2 text-sm" onClick={async () => (await confirmar(`¿Bloquear ${c.nombre}?`, { detalle: 'Dejará de aparecer en la tienda.', aceptar: 'Bloquear', peligro: true })) && intentar(() => guardarComercio({ id: c.id, activo: false }), 'Comercio bloqueado')}>
                  Bloquear
                </button>
              ) : (
                <button className="btn-verde px-3 py-2 text-sm" onClick={() => intentar(() => guardarComercio({ id: c.id, activo: true }), 'Comercio aprobado')}>Aprobar</button>
              )}
            </div>
          )
        })}
      </div>
    </>
  )
}

function Domiciliarios({ db }) {
  const [nuevo, setNuevo] = useState({ nombre: '', telefono: '' })
  return (
    <>
      <Titulo extra={<span className="text-sm font-bold text-suave">{db.domiciliarios.filter((d) => d.activo && d.disponible).length} disponibles</span>}>
        Domiciliarios
      </Titulo>
      <form
        className="card mb-4 grid gap-2 p-4 sm:grid-cols-[1fr_1fr_auto]"
        onSubmit={(e) => {
          e.preventDefault()
          intentar(async () => {
            await guardarDomiciliario({ nombre: nuevo.nombre.trim(), telefono: nuevo.telefono.trim() })
            setNuevo({ nombre: '', telefono: '' })
          }, 'Domiciliario agregado')
        }}
      >
        <input className="input" placeholder="Nombre" required value={nuevo.nombre} onChange={(e) => setNuevo({ ...nuevo, nombre: e.target.value })} />
        <input className="input" placeholder="WhatsApp" inputMode="tel" required value={nuevo.telefono} onChange={(e) => setNuevo({ ...nuevo, telefono: e.target.value })} />
        <button className="btn-verde"><Plus className="size-4" /> Agregar</button>
      </form>
      {!db.domiciliarios.length && <Vacio icono={Bike} titulo="Aún no hay domiciliarios" />}
      <div className="grid gap-2 lg:grid-cols-2">
        {db.domiciliarios.map((d) => {
          const enCurso = db.pedidos.filter((p) => p.domiciliarioId === d.id && ACTIVOS.includes(p.estado)).length
          return (
            <div key={d.id} className={`card flex items-center gap-3 p-3 ${d.activo ? '' : 'opacity-60'}`}>
              <span className="grid size-11 place-items-center rounded-full bg-trae-verde-claro text-trae-verde-oscuro"><Bike className="size-5" /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-extrabold">{d.nombre}</p>
                <p className="text-xs text-suave">{d.telefono} · {enCurso ? `${enCurso} en curso` : 'Sin pedidos'}</p>
              </div>
              <label className="flex items-center gap-2 text-xs font-bold text-suave">
                {d.disponible ? 'Disponible' : 'Ocupado'}
                <Interruptor activo={d.disponible} etiqueta={`${d.nombre} disponible`} onChange={(v) => intentar(() => guardarDomiciliario({ id: d.id, disponible: v }))} />
              </label>
              <button
                className={`btn-sm ${d.activo ? 'btn-rojo' : 'btn-verde'}`}
                onClick={() => intentar(() => guardarDomiciliario({ id: d.id, activo: !d.activo }), d.activo ? 'Domiciliario bloqueado' : 'Domiciliario activado')}
              >
                {d.activo ? 'Bloquear' : 'Activar'}
              </button>
            </div>
          )
        })}
      </div>
    </>
  )
}

function Ajustes({ db }) {
  const [c, setC] = useState(db.config)
  return (
    <>
      <Titulo>Ajustes</Titulo>
      <form
        className="card max-w-lg space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault()
          intentar(() => guardarConfig({ tarifaDomicilio: Number(c.tarifaDomicilio), whatsappTrae: c.whatsappTrae.trim(), ciudad: c.ciudad.trim() }), 'Ajustes guardados')
        }}
      >
        <div>
          <label className="label" htmlFor="tarifa">Tarifa de domicilio</label>
          <div className="relative">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 font-bold text-suave">$</span>
            <input id="tarifa" className="input pl-8" type="number" min="0" step="500" value={c.tarifaDomicilio} onChange={(e) => setC({ ...c, tarifaDomicilio: e.target.value })} />
          </div>
          <p className="mt-1 text-xs text-suave">Se cobra en cada pedido nuevo. Los pedidos anteriores no cambian.</p>
        </div>
        <div>
          <label className="label" htmlFor="wa">WhatsApp de TRÁE</label>
          <input id="wa" className="input" inputMode="tel" value={c.whatsappTrae} onChange={(e) => setC({ ...c, whatsappTrae: e.target.value })} placeholder="300 123 4567" />
          <p className="mt-1 text-xs text-suave">Aparece en el seguimiento del cliente y en "Quiero ser domiciliario".</p>
        </div>
        <div>
          <label className="label" htmlFor="ciudad">Ciudad</label>
          <input id="ciudad" className="input" value={c.ciudad} onChange={(e) => setC({ ...c, ciudad: e.target.value })} />
        </div>
        <button className="btn-verde w-full">Guardar ajustes</button>
      </form>
    </>
  )
}

// El dueño olvidó su clave: se genera una temporal y se le envía por WhatsApp.
async function nuevaClave(c) {
  const ok = await confirmar(`¿Nueva clave para ${c.nombre}?`, {
    detalle: 'Se crea una clave temporal y la anterior deja de servir. Se cierra su sesión en todos los celulares.',
    aceptar: 'Crear clave',
  })
  if (!ok) return
  try {
    const { email, clave } = await restablecerClave(c.id)
    const enviar = await confirmar(`Clave nueva: ${clave}`, {
      detalle: `Correo: ${email}. Envíasela al negocio; puede entrar en /comercio con esa clave.`,
      aceptar: 'Enviar por WhatsApp',
      cancelar: 'Cerrar',
    })
    if (enviar) {
      const texto = `Hola, te escribimos de TRÁE. Tu nueva clave para entrar al panel de ${c.nombre} es: ${clave} (correo: ${email}).`
      window.open(whatsapp(c.telefono, texto), '_blank', 'noopener')
    }
  } catch (e) {
    toast(e.message, 'error')
  }
}
