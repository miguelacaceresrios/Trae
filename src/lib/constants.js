// Estados del pedido (basados en el documento del proyecto).
// "Pedido realizado" y "Esperando confirmación" se unen en uno solo: `realizado`.
export const ESTADOS = {
  realizado: { label: 'Esperando confirmación', corto: 'Nuevo', clase: 'bg-amber-100 text-amber-900' },
  aceptado: { label: 'Pedido aceptado', corto: 'Aceptado', clase: 'bg-sky-100 text-sky-900' },
  preparando: { label: 'Preparando pedido', corto: 'Preparando', clase: 'bg-indigo-100 text-indigo-900' },
  listo: { label: 'Pedido listo', corto: 'Listo', clase: 'bg-violet-100 text-violet-900' },
  asignado: { label: 'Domiciliario asignado', corto: 'Asignado', clase: 'bg-fuchsia-100 text-fuchsia-900' },
  recogido: { label: 'Domiciliario recogió el pedido', corto: 'Recogido', clase: 'bg-orange-100 text-orange-900' },
  en_camino: { label: 'Pedido en camino', corto: 'En camino', clase: 'bg-blue-100 text-blue-900' },
  entregado: { label: 'Pedido entregado', corto: 'Entregado', clase: 'bg-green-100 text-green-900' },
  cancelado: { label: 'Pedido cancelado', corto: 'Cancelado', clase: 'bg-red-100 text-red-900' },
}

// Orden normal del flujo (sin "cancelado").
// Texto del botón que lleva un pedido a cada estado.
export const ACCION = {
  aceptado: 'Aceptar', preparando: 'Empezar a preparar', listo: 'Marcar como listo', asignado: 'Asignar domiciliario',
  recogido: 'Marcar recogido', en_camino: 'Salió a entregar', entregado: 'Marcar entregado',
}

export const FLUJO = ['realizado', 'aceptado', 'preparando', 'listo', 'asignado', 'recogido', 'en_camino', 'entregado']

export const ACTIVOS = FLUJO.filter((e) => e !== 'entregado')

export const siguienteEstado = (estado) => {
  const i = FLUJO.indexOf(estado)
  return i >= 0 && i < FLUJO.length - 1 ? FLUJO[i + 1] : null
}

export const METODOS_PAGO = [
  { id: 'efectivo', label: 'Efectivo contra entrega' },
  { id: 'nequi', label: 'Nequi' },
  { id: 'daviplata', label: 'Daviplata' },
]

const fmt = new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 })
export const pesos = (n) => fmt.format(n || 0)

export const hora = (ts) =>
  new Date(ts).toLocaleString('es-CO', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' })

// Enlace de WhatsApp (Colombia, +57). Acepta teléfonos con o sin indicativo.
export const whatsapp = (telefono, texto) => {
  let t = String(telefono || '').replace(/\D/g, '')
  if (t.length === 10) t = '57' + t
  return `https://wa.me/${t}?text=${encodeURIComponent(texto)}`
}

// Enlace para abrir el pin del cliente en el mapa del celular.
export const enlaceMapa = (u) => (u?.lat != null ? `https://www.google.com/maps/search/?api=1&query=${u.lat},${u.lng}` : null)

// Categorías sugeridas: así no aparecen "Licor", "Licorera" y "Licores" por separado.
export const CATEGORIAS = ['Restaurantes', 'Comidas rápidas', 'Panaderías', 'Mercado', 'Droguerías', 'Licores', 'Frutas y verduras', 'Otros']

// ---------- Productos y promociones ----------

// Emoji según el nombre del producto (mientras no haya fotos). El orden importa.
const EMOJIS = [
  [/pan de queso|almoj[aá]bana|bu[ñn]uelo|pandebono/, '🧀'],
  [/pollo|alitas|nugget/, '🍗'],
  [/hamburgues/, '🍔'],
  [/perro|hot ?dog/, '🌭'],
  [/salchipapa|papas? fritas|papas/, '🍟'],
  [/pizza/, '🍕'],
  [/empanada|arepa/, '🫓'],
  [/carne|\bres\b|chuleta|costilla|asado/, '🥩'],
  [/pescado|mojarra|bagre/, '🐟'],
  [/almuerzo|corriente|bandeja|sopa|caldo/, '🍛'],
  [/arroz/, '🍚'],
  [/torta|pastel|ponqu[eé]|postre/, '🍰'],
  [/pan|baguette|mogolla/, '🥖'],
  [/caf[eé]|tinto/, '☕'],
  [/jugo|limonada|batido/, '🧃'],
  [/gaseosa|coca|refresco|soda/, '🥤'],
  [/cerveza/, '🍺'],
  [/agua|suero/, '💧'],
  [/huevo/, '🥚'],
  [/leche|yogur|kumis/, '🥛'],
  [/aceite/, '🫒'],
  [/queso/, '🧀'],
  [/helado/, '🍦'],
  [/fruta|banano|manzana|mango/, '🍎'],
  [/acetamin|ibupro|pastilla|tableta|c[aá]psula|dolex|medic/, '💊'],
  [/jab[oó]n|champ|shamp|detergente|aseo/, '🧼'],
]
export const emojiProducto = (nombre, defecto = '🛍️') => {
  const n = String(nombre || '').toLowerCase()
  return EMOJIS.find(([r]) => r.test(n))?.[1] || defecto
}

export const enPromo = (p) => Boolean(p.precioAntes && p.precioAntes > p.precio)
export const descuentoPct = (p) => (enPromo(p) ? Math.round((1 - p.precio / p.precioAntes) * 100) : 0)

export const hoyISO = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
// Vigente: activo y dentro de las fechas (si las tiene).
export const vigente = (x) => x.activo && (!x.desde || x.desde <= hoyISO()) && (!x.hasta || x.hasta >= hoyISO())

export const beneficioCupon = (k) =>
  k.tipo === 'porcentaje' ? `${k.valor}% de descuento` : k.tipo === 'valor' ? `${pesos(k.valor)} de descuento` : 'Domicilio gratis'

export const fechaCorta = (iso) =>
  iso ? new Date(iso + 'T12:00:00').toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }) : ''

// Celular colombiano: devuelve los 10 dígitos (sin +57) o null si no es válido.
export const normalizarCelular = (t) => {
  let d = String(t || '').replace(/\D/g, '')
  if (d.length === 12 && d.startsWith('57')) d = d.slice(2)
  return /^3\d{9}$/.test(d) ? d : null
}

// ---------- Negocios ----------

export const tiempoTexto = (c) => (c?.tiempoMin ? `${c.tiempoMin}–${c.tiempoMax} min` : '')

// Formato legible de un celular: 300 123 4567
export const celularBonito = (t) => {
  const d = String(t || '').replace(/\D/g, '')
  return d.length === 10 ? `${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}` : d
}

// Medios de pago que acepta un negocio (efectivo siempre).
export const pagosDe = (c) => METODOS_PAGO.filter((m) => m.id === 'efectivo' || (m.id === 'nequi' && c?.nequi) || (m.id === 'daviplata' && c?.daviplata))
