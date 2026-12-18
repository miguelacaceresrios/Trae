// Capa de datos. Las pantallas leen un "estado" único con useDB() y llaman funciones async.
// Tres modos, con las mismas funciones:
//   · servidor (por defecto): el servidor propio de TRÁE (carpeta server/, Node + SQLite)
//   · supabase: si se compila con VITE_BACKEND=supabase (ver supabase/schema.sql)
//   · demo: vista previa con datos de ejemplo (?demo, solo desarrollo)
// La lógica sensible (precios, comisión, estados) vive en el servidor, no aquí.
import { useEffect, useState, useSyncExternalStore } from 'react'
import { supabase as cliente } from './supabase'
import { toast } from './avisos'
import { demoEstado } from './demo'
import { crearAccionesDemo } from './demoAcciones'
import { crearAccionesServidor } from './servidor'

// Vista previa con datos de ejemplo: solo en desarrollo y con ?demo en la URL.
// (o en una compilación de vista previa hecha con VITE_PERMITIR_DEMO=1).
export const DEMO =
  (import.meta.env.DEV || import.meta.env.VITE_PERMITIR_DEMO === '1') && new URLSearchParams(location.search).has('demo')
export const MODO = DEMO ? 'demo' : import.meta.env.VITE_BACKEND === 'supabase' ? 'supabase' : 'servidor'
const supabase = MODO === 'supabase' ? cliente : null

// Para escrituras: en vista previa no hay base de datos.
const bd = () => {
  if (!supabase) throw new Error('Vista previa: los cambios no se guardan.')
  return supabase
}

let state = {
  listo: false,
  error: null,
  sesion: null,
  perfil: null,
  config: { tarifaDomicilio: 0, whatsappTrae: '', ciudad: 'tu ciudad' },
  comercios: [],
  productos: [],
  domiciliarios: [],
  promociones: [],
  cupones: [], // públicos (o todos, si es admin)
  pedidos: [], // solo los que la sesión actual puede ver (comercio o admin)
}
const listeners = new Set()
const set = (patch) => {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}
const subscribe = (fn) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}
export const useDB = () => useSyncExternalStore(subscribe, () => state)

// Acciones en memoria para la vista previa, o contra el servidor propio.
const demo = DEMO ? crearAccionesDemo(() => state, set) : null
const remoto = MODO === 'servidor' ? crearAccionesServidor(set, () => refrescar()) : null
const alterno = demo || remoto
export const simularPedidoDemo = (comercioId) => demo?.simularPedido(comercioId)

// ---------- Conversión base de datos ↔ app ----------

const mapComercio = (r) => ({
  id: r.id, duenoId: r.dueno_id, nombre: r.nombre, categoria: r.categoria, emoji: r.emoji || '🏪',
  descripcion: r.descripcion || '', telefono: r.telefono, direccion: r.direccion,
  abierto: r.abierto, activo: r.activo, comision: Number(r.comision),
  tiempoMin: r.tiempo_min ?? 25, tiempoMax: r.tiempo_max ?? 40, pedidoMinimo: r.pedido_minimo ?? 0, nequi: r.nequi || '', daviplata: r.daviplata || '',
})
const mapProducto = (r) => ({
  id: r.id, comercioId: r.comercio_id, nombre: r.nombre, descripcion: r.descripcion || '', precio: r.precio,
  precioAntes: r.precio_antes, activo: r.activo,
})
const mapPromocion = (r) => ({
  id: r.id, comercioId: r.comercio_id, titulo: r.titulo, descripcion: r.descripcion || '', etiqueta: r.etiqueta || '',
  color: r.color, activo: r.activo, desde: r.desde, hasta: r.hasta, orden: r.orden,
})
const mapCupon = (r) => ({
  id: r.id, codigo: r.codigo, descripcion: r.descripcion || '', tipo: r.tipo, valor: r.valor, comercioId: r.comercio_id,
  minimo: r.minimo, usosMax: r.usos_max, usosPorCliente: r.usos_por_cliente, asume: r.asume, publico: r.publico,
  activo: r.activo, desde: r.desde, hasta: r.hasta,
})
const mapDomiciliario = (r) => ({ id: r.id, nombre: r.nombre, telefono: r.telefono, disponible: r.disponible, activo: r.activo })
const porId = (a, b) => a.id - b.id
const mapPedido = (r) => ({
  id: r.id, codigo: r.codigo, comercioId: r.comercio_id,
  cliente: { nombre: r.cliente_nombre, telefono: r.cliente_telefono },
  direccion: r.direccion, referencia: r.referencia, pago: r.pago, notas: r.notas,
  subtotal: r.subtotal, domicilio: r.domicilio, total: r.total,
  comisionPct: Number(r.comision_pct), comision: r.comision,
  domiciliarioId: r.domiciliario_id, estado: r.estado, creado: r.creado,
  descuento: r.descuento || 0, cuponCodigo: r.cupon_codigo, cuponAsume: r.cupon_asume,
  items: (r.pedido_items || []).sort(porId).map((i) => ({
    productoId: i.producto_id || 'i' + i.id, nombre: i.nombre, precio: i.precio, cantidad: i.cantidad,
  })),
  historial: (r.pedido_historial || []).sort(porId).map((h) => ({ estado: h.estado, at: h.at })),
})

// Solo copia los campos presentes: permite actualizaciones parciales.
const fila = (obj, mapa) =>
  Object.fromEntries(Object.entries(mapa).filter(([k]) => obj[k] !== undefined).map(([k, col]) => [col, obj[k]]))

const COLS_COMERCIO = {
  nombre: 'nombre', categoria: 'categoria', emoji: 'emoji', descripcion: 'descripcion', telefono: 'telefono',
  direccion: 'direccion', abierto: 'abierto', activo: 'activo', comision: 'comision',
  tiempoMin: 'tiempo_min', tiempoMax: 'tiempo_max', pedidoMinimo: 'pedido_minimo', nequi: 'nequi', daviplata: 'daviplata',
}
const COLS_PRODUCTO = {
  comercioId: 'comercio_id', nombre: 'nombre', descripcion: 'descripcion', precio: 'precio', precioAntes: 'precio_antes', activo: 'activo',
}
const COLS_PROMOCION = {
  comercioId: 'comercio_id', titulo: 'titulo', descripcion: 'descripcion', etiqueta: 'etiqueta', color: 'color',
  activo: 'activo', desde: 'desde', hasta: 'hasta', orden: 'orden',
}
const COLS_CUPON = {
  codigo: 'codigo', descripcion: 'descripcion', tipo: 'tipo', valor: 'valor', comercioId: 'comercio_id', minimo: 'minimo',
  usosMax: 'usos_max', usosPorCliente: 'usos_por_cliente', asume: 'asume', publico: 'publico', activo: 'activo',
  desde: 'desde', hasta: 'hasta',
}
const COLS_DOMICILIARIO = { nombre: 'nombre', telefono: 'telefono', disponible: 'disponible', activo: 'activo' }
const COLS_CONFIG = { tarifaDomicilio: 'tarifa_domicilio', whatsappTrae: 'whatsapp_trae', ciudad: 'ciudad' }

// ---------- Carga y tiempo real ----------

async function cargar() {
  if (remoto) return remoto.cargar()
  const { data: { session } } = await bd().auth.getSession()
  const consultas = [
    supabase.from('config').select('*').single(),
    supabase.from('comercios').select('*').order('nombre'),
    supabase.from('productos').select('*').order('nombre'),
    supabase.from('promociones').select('*').order('orden'),
    supabase.from('cupones').select('*').order('creado', { ascending: false }),
  ]
  if (session) {
    consultas.push(
      supabase.from('perfiles').select('*').eq('id', session.user.id).maybeSingle(),
      supabase.from('domiciliarios').select('*').order('nombre'),
      supabase.from('pedidos').select('*, pedido_items(*), pedido_historial(*)').order('creado', { ascending: false }).limit(300),
    )
  }
  const res = await Promise.all(consultas)
  const fallo = res.find((r) => r.error)
  if (fallo) return set({ listo: true, error: fallo.error.message })

  const [cfg, com, prod, promos, cups, perf, doms, peds] = res
  set({
    listo: true,
    error: null,
    sesion: session,
    perfil: perf?.data ?? null,
    config: { tarifaDomicilio: cfg.data.tarifa_domicilio, whatsappTrae: cfg.data.whatsapp_trae, ciudad: cfg.data.ciudad },
    comercios: com.data.map(mapComercio),
    productos: prod.data.map(mapProducto),
    promociones: promos.data.map(mapPromocion),
    cupones: cups.data.map(mapCupon),
    domiciliarios: doms ? doms.data.map(mapDomiciliario) : [],
    pedidos: peds ? peds.data.map(mapPedido) : [],
  })
}

let temporizador
export const refrescar = () => {
  clearTimeout(temporizador)
  temporizador = setTimeout(() => cargar().catch((e) => set({ listo: true, error: e.message })), 250)
}

if (DEMO) {
  state = { ...state, ...demoEstado }
} else if (remoto) {
  refrescar()
  remoto.escuchar()
  document.addEventListener('visibilitychange', () => !document.hidden && refrescar())
} else if (supabase) {
  refrescar()
  supabase.auth.onAuthStateChange((evento) => {
    if (evento !== 'INITIAL_SESSION' && evento !== 'TOKEN_REFRESHED') refrescar()
  })
  supabase.channel('trae').on('postgres_changes', { event: '*', schema: 'public' }, refrescar).subscribe()
  document.addEventListener('visibilitychange', () => !document.hidden && refrescar())
}

// ---------- Utilidades ----------

const MENSAJES = {
  'Invalid login credentials': 'Correo o contraseña incorrectos.',
  'User already registered': 'Ya existe una cuenta con ese correo.',
  'duplicate key value violates unique constraint "cupones_codigo_key"': 'Ya existe un cupón con ese código.',
  'Email not confirmed': 'Confirma tu correo antes de entrar (revisa tu bandeja).',
  'Password should be at least 6 characters.': 'La contraseña debe tener al menos 6 caracteres.',
}
const revisar = ({ data, error }) => {
  if (error) throw new Error(MENSAJES[error.message] || error.message)
  return data
}

// Ejecuta una acción; muestra un aviso de éxito (opcional) o el error.
export async function intentar(accion, exito) {
  try {
    await accion()
    if (exito) toast(exito)
    return true
  } catch (e) {
    toast(e.message, 'error')
    return false
  }
}

// ---------- Cliente (sin registro) ----------

export async function crearPedido({ comercioId, items, cliente, direccion, referencia, pago, notas, cupon, acepta }) {
  if (alterno) return alterno.crearPedido(...arguments)
  return revisar(
    await bd().rpc('crear_pedido', {
      p_comercio: comercioId,
      p_items: Object.entries(items).map(([producto_id, cantidad]) => ({ producto_id, cantidad })),
      p_nombre: cliente.nombre,
      p_telefono: cliente.telefono,
      p_direccion: direccion,
      p_referencia: referencia,
      p_pago: pago,
      p_notas: notas,
      p_cupon: cupon || null,
      p_acepta: Boolean(acepta),
    }),
  )
}

// Revisa un cupón para mostrar el descuento en el checkout.
// Devuelve { id, codigo, descuento, descripcion, asume } o lanza el motivo.
export async function validarCupon(codigo, comercioId, subtotal, telefono) {
  if (alterno) return alterno.validarCupon(...arguments)
  return revisar(
    await bd().rpc('validar_cupon', { p_codigo: codigo, p_comercio: comercioId, p_subtotal: subtotal, p_telefono: telefono || null }),
  )
}

export async function verPedidos(ids) {
  if (alterno) return alterno.verPedidos(ids)
  if (!ids.length) return []
  return revisar(await bd().rpc('ver_pedidos', { p_ids: ids }))
}

export async function cancelarPedidoCliente(id) {
  if (alterno) return alterno.cancelarPedidoCliente(...arguments)
  revisar(await bd().rpc('cancelar_pedido_cliente', { p_id: id }))
}

// Pedidos del cliente, actualizados cada pocos segundos.
export function usePedidosCliente(ids, intervalo = 8000) {
  if (DEMO) intervalo = 1500
  const clave = ids.join(',')
  const [st, setSt] = useState({ cargando: true, pedidos: [], error: null })
  const [tick, setTick] = useState(0)

  useEffect(() => {
    let vivo = true
    const correr = async () => {
      try {
        const pedidos = await verPedidos(clave ? clave.split(',') : [])
        if (vivo) setSt({ cargando: false, pedidos, error: null })
      } catch (e) {
        if (vivo) setSt((s) => ({ ...s, cargando: false, error: e.message }))
      }
    }
    correr()
    const t = setInterval(correr, intervalo)
    const alVolver = () => !document.hidden && correr()
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      vivo = false
      clearInterval(t)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [clave, intervalo, tick])

  return { ...st, recargar: () => setTick((n) => n + 1) }
}

// ---------- Sesión ----------

export async function iniciarSesion(email, password) {
  if (remoto) return remoto.iniciarSesion(email, password)
  revisar(await bd().auth.signInWithPassword({ email: email.trim(), password }))
}

export async function cerrarSesion() {
  if (remoto) return remoto.cerrarSesion()
  if (supabase) await supabase.auth.signOut()
}

// Registro de un negocio: crea la cuenta y el comercio (pendiente de aprobación).
// Devuelve true si quedó con sesión iniciada, false si debe confirmar su correo.
export async function registrarComercio({ email, password, nombre, telefono, comercio }) {
  if (remoto) return remoto.registrarComercio(...arguments)
  const data = revisar(
    await bd().auth.signUp({
      email: email.trim(),
      password,
      options: { data: { rol: 'comercio', nombre, telefono, comercio } },
    }),
  )
  return Boolean(data.session)
}

// ---------- Pedidos (comercio / admin) ----------

export async function cambiarEstado(pedidoId, estado) {
  if (alterno) return alterno.cambiarEstado(...arguments)
  revisar(await bd().rpc('cambiar_estado', { p_id: pedidoId, p_estado: estado }))
  refrescar()
}

export async function asignarDomiciliario(pedidoId, domiciliarioId) {
  if (alterno) return alterno.asignarDomiciliario(...arguments)
  revisar(await bd().rpc('asignar_domiciliario', { p_id: pedidoId, p_domiciliario: domiciliarioId || null }))
  refrescar()
}

// ---------- Catálogo y administración ----------

export async function guardarComercio(datos) {
  if (alterno) return alterno.guardarComercio(...arguments)
  const row = fila(datos, COLS_COMERCIO)
  if (datos.id) revisar(await bd().from('comercios').update(row).eq('id', datos.id))
  else revisar(await bd().from('comercios').insert({ activo: true, ...row }))
  refrescar()
}

export async function guardarProducto(datos) {
  if (alterno) return alterno.guardarProducto(...arguments)
  const row = fila(datos, COLS_PRODUCTO)
  if (datos.id) revisar(await bd().from('productos').update(row).eq('id', datos.id))
  else revisar(await bd().from('productos').insert(row))
  refrescar()
}

export async function eliminarProducto(id) {
  if (alterno) return alterno.eliminarProducto(...arguments)
  revisar(await bd().from('productos').delete().eq('id', id))
  refrescar()
}

export async function guardarDomiciliario(datos) {
  if (alterno) return alterno.guardarDomiciliario(...arguments)
  const row = fila(datos, COLS_DOMICILIARIO)
  if (datos.id) revisar(await bd().from('domiciliarios').update(row).eq('id', datos.id))
  else revisar(await bd().from('domiciliarios').insert(row))
  refrescar()
}

export async function guardarConfig(cambios) {
  if (alterno) return alterno.guardarConfig(...arguments)
  revisar(await bd().from('config').update(fila(cambios, COLS_CONFIG)).eq('id', 1))
  refrescar()
}

// Clave temporal para el dueño de un negocio (solo con el servidor propio).
export async function restablecerClave(comercioId) {
  if (MODO !== 'servidor') throw new Error('Disponible solo con el servidor de TRÁE.')
  return remoto.restablecerClave(comercioId)
}

// ---------- Promociones y cupones (admin) ----------

export async function guardarPromocion(datos) {
  if (alterno) return alterno.guardarPromocion(...arguments)
  const row = fila(datos, COLS_PROMOCION)
  if (datos.id) revisar(await bd().from('promociones').update(row).eq('id', datos.id))
  else revisar(await bd().from('promociones').insert(row))
  refrescar()
}

export async function eliminarPromocion(id) {
  if (alterno) return alterno.eliminarPromocion(...arguments)
  revisar(await bd().from('promociones').delete().eq('id', id))
  refrescar()
}

export async function guardarCupon(datos) {
  if (alterno) return alterno.guardarCupon(...arguments)
  const row = fila({ ...datos, codigo: datos.codigo?.trim().toUpperCase() }, COLS_CUPON)
  if (datos.id) revisar(await bd().from('cupones').update(row).eq('id', datos.id))
  else revisar(await bd().from('cupones').insert(row))
  refrescar()
}

export async function eliminarCupon(id) {
  if (alterno) return alterno.eliminarCupon(...arguments)
  revisar(await bd().from('cupones').delete().eq('id', id))
  refrescar()
}
