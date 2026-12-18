// Capa de datos. Las pantallas leen un "estado" único con useDB() y llaman funciones async.
// Dos modos, con las mismas funciones:
//   · servidor (por defecto): el servidor propio de TRÁE (carpeta server/, Node + SQLite)
//   · demo: vista previa con datos de ejemplo (?demo, solo desarrollo)
// La lógica sensible (precios, comisión, estados) vive en el servidor, no aquí.
import { useEffect, useState, useSyncExternalStore } from 'react'
import { toast } from './avisos'
import { demoEstado } from './demo'
import { crearAccionesDemo } from './demoAcciones'
import { crearAccionesServidor } from './servidor'

// Vista previa con datos de ejemplo: solo en desarrollo y con ?demo en la URL.
// (o en una compilación de vista previa hecha con VITE_PERMITIR_DEMO=1).
export const DEMO =
  import.meta.env.VITE_SOLO_DEMO === '1' ||
  (import.meta.env.DEV || import.meta.env.VITE_PERMITIR_DEMO === '1') && new URLSearchParams(location.search).has('demo')
export const MODO = DEMO ? 'demo' : 'servidor'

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
const remoto = DEMO ? null : crearAccionesServidor(set, () => refrescar())
const acciones = demo || remoto
export const simularPedidoDemo = (comercioId) => demo?.simularPedido(comercioId)

// Llama la acción del modo actual; si la vista previa no la tiene, lo avisa.
const hacer = (nombre, ...args) => {
  if (!acciones[nombre]) throw new Error('Vista previa: los cambios no se guardan.')
  return acciones[nombre](...args)
}

// ---------- Carga y tiempo real ----------

let temporizador
export const refrescar = () => {
  if (!remoto) return
  clearTimeout(temporizador)
  temporizador = setTimeout(() => remoto.cargar().catch((e) => set({ listo: true, error: e.message })), 250)
}

if (DEMO) {
  state = { ...state, ...demoEstado }
} else {
  refrescar()
  remoto.escuchar()
  document.addEventListener('visibilitychange', () => !document.hidden && refrescar())
}

// ---------- Utilidades ----------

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

export async function crearPedido(datos) {
  return hacer('crearPedido', datos)
}

// Revisa un cupón para mostrar el descuento en el checkout.
// Devuelve { id, codigo, descuento, descripcion, asume } o lanza el motivo.
export async function validarCupon(codigo, comercioId, subtotal, telefono) {
  return hacer('validarCupon', codigo, comercioId, subtotal, telefono)
}

export async function verPedidos(ids) {
  return hacer('verPedidos', ids)
}

export async function cancelarPedidoCliente(id) {
  return hacer('cancelarPedidoCliente', id)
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
  return hacer('iniciarSesion', email, password)
}

export async function cerrarSesion() {
  return acciones.cerrarSesion?.()
}

// Registro de un negocio: crea la cuenta y el comercio (pendiente de aprobación).
// Devuelve true si quedó con sesión iniciada, false si debe confirmar su correo.
export async function registrarComercio(datos) {
  return hacer('registrarComercio', datos)
}

// ---------- Pedidos (comercio / admin) ----------

export async function cambiarEstado(pedidoId, estado) {
  return hacer('cambiarEstado', pedidoId, estado)
}

export async function asignarDomiciliario(pedidoId, domiciliarioId) {
  return hacer('asignarDomiciliario', pedidoId, domiciliarioId)
}

// ---------- Catálogo y administración ----------

export async function guardarComercio(datos) {
  return hacer('guardarComercio', datos)
}

export async function guardarProducto(datos) {
  return hacer('guardarProducto', datos)
}

// Foto de un negocio o producto. datos: imagen ya preparada con prepararFoto, o vacío para quitarla.
export async function subirFoto(tabla, id, datos) {
  return hacer('subirFoto', tabla, id, datos)
}

export async function eliminarProducto(id) {
  return hacer('eliminarProducto', id)
}

export async function guardarDomiciliario(datos) {
  return hacer('guardarDomiciliario', datos)
}

export async function guardarConfig(cambios) {
  return hacer('guardarConfig', cambios)
}

// Clave temporal para el dueño de un negocio (solo con el servidor propio).
export async function restablecerClave(comercioId) {
  return hacer('restablecerClave', comercioId)
}

// ---------- Promociones y cupones (admin) ----------

export async function guardarPromocion(datos) {
  return hacer('guardarPromocion', datos)
}

export async function eliminarPromocion(id) {
  return hacer('eliminarPromocion', id)
}

export async function guardarCupon(datos) {
  return hacer('guardarCupon', datos)
}

export async function eliminarCupon(id) {
  return hacer('eliminarCupon', id)
}
