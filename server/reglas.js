// Reglas del negocio de TRÁE. Todo lo que tiene que ver con plata, permisos y
// estados se decide aquí, en el servidor; el celular del cliente no puede alterarlo.
import { CARPETA_FOTOS, ahora, db, nuevoId, transaccion } from './basedatos.js'
import { randomInt } from 'node:crypto'
import { rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { ErrorTrae, cifrar } from './auth.js'

// ---------- Utilidades ----------

const ESTADOS = ['realizado', 'aceptado', 'preparando', 'listo', 'asignado', 'recogido', 'en_camino', 'entregado', 'cancelado']
const EN_CURSO = ESTADOS.filter((e) => !['entregado', 'cancelado'].includes(e))
const COLORES = ['verde', 'amarillo', 'azul', 'rojo', 'morado']

// Fecha de hoy en Colombia (UTC-5), formato AAAA-MM-DD.
export const hoyCO = () => new Date(Date.now() - 5 * 3600e3).toISOString().slice(0, 10)

const pesos = (n) => '$' + Math.round(n).toLocaleString('es-CO')

export function normalizarCelular(t) {
  let d = String(t || '').replace(/\D/g, '')
  if (d.length === 12 && d.startsWith('57')) d = d.slice(2)
  return /^3\d{9}$/.test(d) ? d : null
}
const ocultarCelular = (t) => (t && t.length === 10 ? `${t.slice(0, 3)} *** ${t.slice(-4)}` : '')

const texto = (max = 200) => (v) => String(v ?? '').trim().slice(0, max)
const entero = ({ min = 0, max = 1e9, nulo = false } = {}) => (v) => {
  if (nulo && (v === null || v === undefined || v === '')) return null
  const n = Math.round(Number(v))
  if (!Number.isFinite(n) || n < min || n > max) throw new ErrorTrae('Revisa los valores numéricos.')
  return n
}
const si = (v) => (v ? 1 : 0)
const fecha = (v) => {
  if (!v) return null
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(v))) throw new ErrorTrae('Fecha inválida.')
  return String(v)
}
const deLista = (lista, def) => (v) => {
  if (v === undefined || v === null || v === '') return def
  if (!lista.includes(v)) throw new ErrorTrae('Valor no permitido.')
  return v
}
const idOpcional = (v) => (v ? String(v).slice(0, 64) : null)

// ---------- Tablas editables desde los paneles ----------
// cols: nombre en la app → columna en SQLite. validar: cómo se limpia cada campo.

const TABLAS = {
  comercios: {
    cols: {
      id: 'id', duenoId: 'dueno_id', nombre: 'nombre', categoria: 'categoria', emoji: 'emoji', descripcion: 'descripcion', telefono: 'telefono',
      direccion: 'direccion', abierto: 'abierto', activo: 'activo', comision: 'comision', tiempoMin: 'tiempo_min', tiempoMax: 'tiempo_max',
      pedidoMinimo: 'pedido_minimo', nequi: 'nequi', daviplata: 'daviplata', foto: 'foto',
    },
    bool: ['abierto', 'activo'],
    validar: {
      nombre: texto(120), categoria: texto(60), emoji: texto(8), descripcion: texto(300), telefono: texto(30), direccion: texto(200),
      abierto: si, activo: si,
      tiempoMin: entero({ min: 5, max: 240 }), tiempoMax: entero({ min: 5, max: 240 }), pedidoMinimo: entero({ max: 500000 }),
      nequi: (v) => String(v ?? '').replace(/\D/g, '').slice(0, 12), daviplata: (v) => String(v ?? '').replace(/\D/g, '').slice(0, 12),
      comision: (v) => {
        const n = Number(v)
        if (!(n >= 0 && n <= 100)) throw new ErrorTrae('La comisión debe estar entre 0 y 100.')
        return n
      },
    },
    obligatorios: ['nombre'],
    conCreado: true,
  },
  productos: {
    cols: { id: 'id', comercioId: 'comercio_id', nombre: 'nombre', descripcion: 'descripcion', precio: 'precio', precioAntes: 'precio_antes', activo: 'activo', foto: 'foto' },
    bool: ['activo'],
    validar: { comercioId: texto(64), nombre: texto(120), descripcion: texto(300), precio: entero(), precioAntes: entero({ nulo: true }), activo: si },
    obligatorios: ['comercioId', 'nombre', 'precio'],
    conCreado: true,
  },
  domiciliarios: {
    cols: { id: 'id', nombre: 'nombre', telefono: 'telefono', disponible: 'disponible', activo: 'activo' },
    bool: ['disponible', 'activo'],
    validar: { nombre: texto(120), telefono: texto(30), disponible: si, activo: si },
    obligatorios: ['nombre', 'telefono'],
  },
  promociones: {
    cols: { id: 'id', comercioId: 'comercio_id', titulo: 'titulo', descripcion: 'descripcion', etiqueta: 'etiqueta', color: 'color', activo: 'activo', desde: 'desde', hasta: 'hasta', orden: 'orden' },
    bool: ['activo'],
    validar: {
      comercioId: idOpcional, titulo: texto(80), descripcion: texto(200), etiqueta: texto(12), color: deLista(COLORES, 'verde'),
      activo: si, desde: fecha, hasta: fecha, orden: entero({ max: 999 }),
    },
    obligatorios: ['titulo'],
  },
  cupones: {
    cols: {
      id: 'id', codigo: 'codigo', descripcion: 'descripcion', tipo: 'tipo', valor: 'valor', comercioId: 'comercio_id', minimo: 'minimo',
      usosMax: 'usos_max', usosPorCliente: 'usos_por_cliente', asume: 'asume', publico: 'publico', activo: 'activo', desde: 'desde', hasta: 'hasta',
    },
    bool: ['publico', 'activo'],
    validar: {
      codigo: (v) => {
        const c = String(v || '').trim().toUpperCase()
        if (!/^[A-Z0-9]{3,20}$/.test(c)) throw new ErrorTrae('El código debe tener de 3 a 20 letras o números.')
        return c
      },
      descripcion: texto(160), tipo: deLista(['porcentaje', 'valor', 'domicilio']), valor: entero(), comercioId: idOpcional,
      minimo: entero(), usosMax: entero({ min: 1, nulo: true }), usosPorCliente: entero({ min: 1, max: 100 }),
      asume: deLista(['trae', 'comercio'], 'trae'), publico: si, activo: si, desde: fecha, hasta: fecha,
    },
    obligatorios: ['codigo', 'tipo'],
    conCreado: true,
  },
}

// Campos que un negocio puede cambiar de su propio perfil (no comisión ni aprobación).
const EDITABLE_POR_COMERCIO = ['nombre', 'categoria', 'emoji', 'descripcion', 'telefono', 'direccion', 'abierto', 'tiempoMin', 'tiempoMax', 'pedidoMinimo', 'nequi', 'daviplata']

function aApp(tabla, fila) {
  const def = TABLAS[tabla]
  const o = {}
  for (const [k, c] of Object.entries(def.cols)) o[k] = def.bool.includes(k) ? Boolean(fila[c]) : fila[c]
  return o
}

const config = () => db.prepare('SELECT * FROM config WHERE id = 1').get()
const esDueno = (usuario, comercioId) =>
  Boolean(usuario && comercioId && db.prepare('SELECT 1 FROM comercios WHERE id = ? AND dueno_id = ?').get(comercioId, usuario.id))

function pedidoApp(f) {
  return {
    id: f.id, codigo: f.codigo, comercioId: f.comercio_id,
    cliente: { nombre: f.cliente_nombre, telefono: f.cliente_telefono },
    direccion: f.direccion, referencia: f.referencia, pago: f.pago, notas: f.notas,
    ubicacion: f.lat != null && f.lng != null ? { lat: f.lat, lng: f.lng } : null,
    items: JSON.parse(f.items), subtotal: f.subtotal, domicilio: f.domicilio, descuento: f.descuento, total: f.total,
    comisionPct: f.comision_pct, comision: f.comision, cuponCodigo: f.cupon_codigo, cuponAsume: f.cupon_asume,
    domiciliarioId: f.domiciliario_id, estado: f.estado, historial: JSON.parse(f.historial), creado: f.creado,
  }
}

// ---------- Estado completo para la app ----------

export function estado(usuario) {
  const c = config()
  const admin = usuario?.rol === 'admin'
  const comercios = (admin
    ? db.prepare('SELECT * FROM comercios ORDER BY nombre').all()
    : db.prepare('SELECT * FROM comercios WHERE activo = 1 OR dueno_id = ? ORDER BY nombre').all(usuario?.id ?? '')
  ).map((f) => aApp('comercios', f))
  const visibles = new Set(comercios.map((x) => x.id))
  const productos = db.prepare('SELECT * FROM productos ORDER BY nombre').all().filter((p) => visibles.has(p.comercio_id)).map((f) => aApp('productos', f))
  const promociones = (admin
    ? db.prepare('SELECT * FROM promociones ORDER BY orden').all()
    : db.prepare('SELECT * FROM promociones WHERE activo = 1 AND (hasta IS NULL OR hasta >= ?) ORDER BY orden').all(hoyCO())
  ).map((f) => aApp('promociones', f))
  const cupones = (admin
    ? db.prepare('SELECT * FROM cupones ORDER BY creado DESC').all()
    : db.prepare('SELECT * FROM cupones WHERE activo = 1 AND publico = 1 ORDER BY creado DESC').all()
  ).map((f) => aApp('cupones', f))

  let pedidos = []
  if (admin) pedidos = db.prepare('SELECT * FROM pedidos ORDER BY creado DESC LIMIT 300').all()
  else if (usuario?.rol === 'comercio') {
    pedidos = db.prepare(
      'SELECT p.* FROM pedidos p JOIN comercios c ON c.id = p.comercio_id WHERE c.dueno_id = ? ORDER BY p.creado DESC LIMIT 300',
    ).all(usuario.id)
  }

  return {
    config: { tarifaDomicilio: c.tarifa_domicilio, whatsappTrae: c.whatsapp_trae, ciudad: c.ciudad },
    comercios, productos, promociones, cupones,
    sesion: usuario ? { user: { id: usuario.id, email: usuario.email } } : null,
    perfil: usuario ? { rol: usuario.rol, nombre: usuario.nombre } : null,
    domiciliarios: usuario ? db.prepare('SELECT * FROM domiciliarios ORDER BY nombre').all().map((f) => aApp('domiciliarios', f)) : [],
    pedidos: pedidos.map(pedidoApp),
  }
}

// ---------- Cupones ----------

export function validarCupon({ codigo, comercioId, subtotal, telefono }) {
  const k = db.prepare('SELECT * FROM cupones WHERE codigo = ?').get(String(codigo || '').trim().toUpperCase())
  const hoy = hoyCO()
  if (!k || !k.activo) throw new ErrorTrae('Este cupón no existe o ya no está activo')
  if (k.desde && hoy < k.desde) throw new ErrorTrae('Este cupón todavía no está vigente')
  if (k.hasta && hoy > k.hasta) throw new ErrorTrae('Este cupón ya venció')
  if (k.comercio_id && k.comercio_id !== comercioId) throw new ErrorTrae('Este cupón es de otro negocio')
  const sub = Number(subtotal) || 0
  if (sub < k.minimo) throw new ErrorTrae(`Este cupón aplica para compras desde ${pesos(k.minimo)}`)
  if (k.usos_max) {
    const n = db.prepare("SELECT COUNT(*) n FROM pedidos WHERE cupon_codigo = ? AND estado <> 'cancelado'").get(k.codigo).n
    if (n >= k.usos_max) throw new ErrorTrae('Este cupón ya se agotó')
  }
  const tel = normalizarCelular(telefono)
  if (tel) {
    const n = db.prepare("SELECT COUNT(*) n FROM pedidos WHERE cupon_codigo = ? AND estado <> 'cancelado' AND cliente_telefono = ?").get(k.codigo, tel).n
    if (n >= k.usos_por_cliente) throw new ErrorTrae('Ya usaste este cupón')
  }
  const descuento = k.tipo === 'porcentaje' ? Math.round((sub * Math.min(k.valor, 100)) / 100)
    : k.tipo === 'valor' ? Math.min(k.valor, sub) : config().tarifa_domicilio
  return { id: k.id, codigo: k.codigo, descuento, descripcion: k.descripcion, asume: k.asume }
}

// ---------- Pedidos del cliente (sin cuenta) ----------

// Pin del GPS del cliente: opcional; si llega mal formado se rechaza.
function leerUbicacion(u) {
  if (u == null) return null
  const lat = Number(u.lat)
  const lng = Number(u.lng)
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) {
    throw new ErrorTrae('La ubicación no es válida')
  }
  const redondear = (n) => Math.round(n * 1e6) / 1e6
  return { lat: redondear(lat), lng: redondear(lng) }
}

export function crearPedido(d) {
  if (!d?.acepta) throw new ErrorTrae('Debes aceptar la política de tratamiento de datos')
  const tel = normalizarCelular(d.cliente?.telefono)
  if (!tel) throw new ErrorTrae('Revisa tu número de celular (10 dígitos, empieza por 3)')
  const nombre = texto(120)(d.cliente?.nombre)
  const direccion = texto(200)(d.direccion)
  if (!nombre || !direccion) throw new ErrorTrae('Faltan datos de entrega')
  const ubicacion = leerUbicacion(d.ubicacion)

  return transaccion(() => {
    // Freno contra pedidos falsos: máximo 2 en curso y 5 por hora por celular
    const enCurso = db.prepare(`SELECT COUNT(*) n FROM pedidos WHERE cliente_telefono = ? AND estado IN (${EN_CURSO.map(() => '?').join(',')})`).get(tel, ...EN_CURSO).n
    if (enCurso >= 2) throw new ErrorTrae('Ya tienes 2 pedidos en curso. Espera a que lleguen para pedir de nuevo')
    const haceUnaHora = new Date(Date.now() - 3600e3).toISOString()
    if (db.prepare('SELECT COUNT(*) n FROM pedidos WHERE cliente_telefono = ? AND creado > ?').get(tel, haceUnaHora).n >= 5) {
      throw new ErrorTrae('Hiciste muchos pedidos en la última hora. Intenta más tarde')
    }

    const c = db.prepare('SELECT * FROM comercios WHERE id = ?').get(String(d.comercioId || ''))
    if (!c || !c.activo) throw new ErrorTrae('Este negocio no está disponible')
    if (!c.abierto) throw new ErrorTrae('Este negocio está cerrado en este momento')

    const entradas = Object.entries(d.items || {})
    if (!entradas.length || entradas.length > 50) throw new ErrorTrae('El carrito está vacío')
    const items = entradas.map(([productoId, cant]) => {
      const cantidad = Math.round(Number(cant))
      if (!(cantidad >= 1 && cantidad <= 99)) throw new ErrorTrae('Cantidad inválida')
      const p = db.prepare('SELECT * FROM productos WHERE id = ? AND comercio_id = ? AND activo = 1').get(String(productoId), c.id)
      if (!p) throw new ErrorTrae('Un producto del carrito ya no está disponible')
      return { productoId: p.id, nombre: p.nombre, precio: p.precio, cantidad }
    })

    const cfg = config()
    const subtotal = items.reduce((s, i) => s + i.precio * i.cantidad, 0)
    if (c.pedido_minimo && subtotal < c.pedido_minimo) {
      throw new ErrorTrae(`El pedido mínimo en ${c.nombre} es ${pesos(c.pedido_minimo)} en productos`)
    }
    const k = d.cupon ? validarCupon({ codigo: d.cupon, comercioId: c.id, subtotal, telefono: tel }) : null
    const descuento = k?.descuento || 0
    const consecutivo = cfg.consecutivo + 1
    db.prepare('UPDATE config SET consecutivo = ? WHERE id = 1').run(consecutivo)
    const id = nuevoId()
    const momento = ahora()

    db.prepare(`INSERT INTO pedidos (id, codigo, comercio_id, cliente_nombre, cliente_telefono, direccion, referencia, lat, lng, pago, notas,
        items, subtotal, domicilio, descuento, total, comision_pct, comision, cupon_codigo, cupon_asume, estado, historial,
        acepto_politica, creado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'realizado', ?, ?, ?)`).run(
      id, `TR-${consecutivo}`, c.id, nombre, tel, direccion, texto(200)(d.referencia), ubicacion?.lat ?? null, ubicacion?.lng ?? null, texto(40)(d.pago) || 'Efectivo', texto(500)(d.notas),
      JSON.stringify(items), subtotal, cfg.tarifa_domicilio, descuento, subtotal + cfg.tarifa_domicilio - descuento,
      c.comision, Math.round((subtotal * c.comision) / 100), k?.codigo ?? null, k?.asume ?? null,
      JSON.stringify([{ estado: 'realizado', at: momento }]), momento, momento,
    )
    return id
  })
}

// Seguimiento: quien tiene el id del pedido (no adivinable) puede verlo.
// El teléfono va parcialmente oculto por si el enlace se reenvía.
export function verPedidos(ids) {
  const lista = (Array.isArray(ids) ? ids : []).slice(0, 50).map(String)
  if (!lista.length) return []
  const filas = db.prepare(`
    SELECT p.*, c.nombre c_nombre, c.emoji c_emoji, c.telefono c_telefono, c.nequi c_nequi, c.daviplata c_daviplata,
      d.nombre d_nombre, d.telefono d_telefono
    FROM pedidos p JOIN comercios c ON c.id = p.comercio_id LEFT JOIN domiciliarios d ON d.id = p.domiciliario_id
    WHERE p.id IN (${lista.map(() => '?').join(',')}) ORDER BY p.creado DESC`).all(...lista)
  return filas.map((f) => {
    const p = pedidoApp(f)
    delete p.comision
    delete p.comisionPct
    p.ubicacion = Boolean(p.ubicacion)
    return {
      ...p,
      cliente: { nombre: p.cliente.nombre, telefono: ocultarCelular(p.cliente.telefono) },
      comercio: { nombre: f.c_nombre, emoji: f.c_emoji, telefono: f.c_telefono, nequi: f.c_nequi, daviplata: f.c_daviplata },
      domiciliario: f.d_nombre ? { nombre: f.d_nombre, telefono: f.d_telefono } : null,
    }
  })
}

function moverEstado(id, estado) {
  const f = db.prepare('SELECT estado, historial FROM pedidos WHERE id = ?').get(id)
  const historial = JSON.parse(f.historial)
  historial.push({ estado, at: ahora() })
  db.prepare('UPDATE pedidos SET estado = ?, historial = ? WHERE id = ?').run(estado, JSON.stringify(historial), id)
}

export function cancelarPorCliente(id) {
  transaccion(() => {
    const p = db.prepare('SELECT estado FROM pedidos WHERE id = ?').get(String(id))
    if (!p || p.estado !== 'realizado') throw new ErrorTrae('Este pedido ya no se puede cancelar')
    moverEstado(String(id), 'cancelado')
  })
}

// ---------- Pedidos (comercio y admin) ----------

export function cambiarEstado(usuario, id, estado) {
  if (!ESTADOS.includes(estado)) throw new ErrorTrae('Estado inválido')
  transaccion(() => {
    const p = db.prepare('SELECT * FROM pedidos WHERE id = ?').get(String(id))
    if (!p) throw new ErrorTrae('Pedido no encontrado', 404)
    let ok = false
    if (usuario?.rol === 'admin') ok = !['entregado', 'cancelado'].includes(p.estado)
    else if (esDueno(usuario, p.comercio_id)) {
      ok = (p.estado === 'realizado' && ['aceptado', 'cancelado'].includes(estado))
        || (p.estado === 'aceptado' && estado === 'preparando')
        || (p.estado === 'preparando' && estado === 'listo')
    }
    if (!ok) throw new ErrorTrae('No tienes permiso para este cambio', 403)
    if (['asignado', 'recogido', 'en_camino', 'entregado'].includes(estado) && !p.domiciliario_id) {
      throw new ErrorTrae('Primero asigna un domiciliario')
    }
    moverEstado(p.id, estado)
    if (estado === 'listo' && p.domiciliario_id) moverEstado(p.id, 'asignado')
  })
}

export function asignarDomiciliario(usuario, id, domiciliarioId) {
  if (usuario?.rol !== 'admin') throw new ErrorTrae('Solo el administrador asigna domiciliarios', 403)
  transaccion(() => {
    const p = db.prepare('SELECT * FROM pedidos WHERE id = ?').get(String(id))
    if (!p || ['recogido', 'en_camino', 'entregado', 'cancelado'].includes(p.estado)) {
      throw new ErrorTrae('Este pedido ya no admite cambio de domiciliario')
    }
    const dom = domiciliarioId ? String(domiciliarioId) : null
    if (dom && !db.prepare('SELECT 1 FROM domiciliarios WHERE id = ?').get(dom)) throw new ErrorTrae('Domiciliario no encontrado')
    db.prepare('UPDATE pedidos SET domiciliario_id = ? WHERE id = ?').run(dom, p.id)
    if (dom && p.estado === 'listo') moverEstado(p.id, 'asignado')
  })
}

// ---------- Guardar y eliminar desde los paneles ----------

export function guardar(usuario, tabla, datos = {}) {
  const def = TABLAS[tabla]
  if (!def) throw new ErrorTrae('No encontrado', 404)
  if (!usuario) throw new ErrorTrae('Inicia sesión para continuar', 401)
  const admin = usuario.rol === 'admin'
  const id = datos.id ? String(datos.id) : null
  let campos = Object.keys(datos).filter((k) => k !== 'id' && def.validar[k])

  const existente = id ? db.prepare(`SELECT * FROM ${tabla} WHERE id = ?`).get(id) : null
  if (id && !existente) throw new ErrorTrae('No encontrado', 404)

  // Permisos de un negocio sobre lo suyo
  if (!admin) {
    if (tabla === 'comercios') {
      if (!id || existente.dueno_id !== usuario.id) throw new ErrorTrae('No tienes permiso', 403)
      campos = campos.filter((k) => EDITABLE_POR_COMERCIO.includes(k))
    } else if (tabla === 'productos') {
      const comercioId = id ? existente.comercio_id : datos.comercioId
      if (!esDueno(usuario, comercioId)) throw new ErrorTrae('No tienes permiso', 403)
      if (id) campos = campos.filter((k) => k !== 'comercioId')
    } else {
      throw new ErrorTrae('No tienes permiso', 403)
    }
  }

  const valores = Object.fromEntries(campos.map((k) => [def.cols[k], def.validar[k](datos[k])]))

  try {
    if (id) {
      if (!campos.length) return id
      const sets = Object.keys(valores).map((c) => `${c} = ?`).join(', ')
      db.prepare(`UPDATE ${tabla} SET ${sets} WHERE id = ?`).run(...Object.values(valores), id)
      return id
    }
    for (const k of def.obligatorios) {
      if (valores[def.cols[k]] === undefined || valores[def.cols[k]] === '') throw new ErrorTrae('Faltan datos obligatorios.')
    }
    if (tabla === 'comercios' && valores.activo === undefined) valores.activo = 1
    if (tabla === 'productos' && !db.prepare('SELECT 1 FROM comercios WHERE id = ?').get(valores.comercio_id)) {
      throw new ErrorTrae('Negocio no encontrado')
    }
    const nuevo = nuevoId()
    const fila = { id: nuevo, ...valores, ...(def.conCreado ? { creado: ahora() } : {}) }
    db.prepare(`INSERT INTO ${tabla} (${Object.keys(fila).join(', ')}) VALUES (${Object.keys(fila).map(() => '?').join(', ')})`).run(...Object.values(fila))
    return nuevo
  } catch (e) {
    if (String(e.message).includes('UNIQUE') && tabla === 'cupones') throw new ErrorTrae('Ya existe un cupón con ese código.')
    throw e
  }
}

export function eliminar(usuario, tabla, id) {
  if (!usuario) throw new ErrorTrae('Inicia sesión para continuar', 401)
  if (!['productos', 'promociones', 'cupones'].includes(tabla)) throw new ErrorTrae('No permitido', 403)
  const fila = db.prepare(`SELECT * FROM ${tabla} WHERE id = ?`).get(String(id))
  if (!fila) return
  const permitido = usuario.rol === 'admin' || (tabla === 'productos' && esDueno(usuario, fila.comercio_id))
  if (!permitido) throw new ErrorTrae('No tienes permiso', 403)
  db.prepare(`DELETE FROM ${tabla} WHERE id = ?`).run(String(id))
  if (tabla === 'productos') borrarFoto(fila.id)
}

// ---------- Fotos ----------
// Llegan ya reducidas desde el navegador (WebP o JPEG). Se guardan como archivo, no en la base.
const MAX_FOTO = 300_000

function borrarFoto(id) {
  for (const ext of ['webp', 'jpg']) rmSync(join(CARPETA_FOTOS, `${id}.${ext}`), { force: true })
}

export function guardarFoto(usuario, tabla, id, datos) {
  if (!usuario) throw new ErrorTrae('Inicia sesión para continuar', 401)
  if (!['comercios', 'productos'].includes(tabla)) throw new ErrorTrae('No encontrado', 404)
  const fila = db.prepare(`SELECT * FROM ${tabla} WHERE id = ?`).get(String(id))
  if (!fila) throw new ErrorTrae('No encontrado', 404)
  const dueno = tabla === 'comercios' ? fila.dueno_id === usuario.id : esDueno(usuario, fila.comercio_id)
  if (usuario.rol !== 'admin' && !dueno) throw new ErrorTrae('No tienes permiso', 403)

  borrarFoto(fila.id)
  if (!datos) {
    db.prepare(`UPDATE ${tabla} SET foto = '' WHERE id = ?`).run(fila.id)
    return ''
  }
  const m = String(datos).match(/^data:image\/(webp|jpeg);base64,([A-Za-z0-9+/=]+)$/)
  if (!m) throw new ErrorTrae('La foto debe ser una imagen.')
  const bytes = Buffer.from(m[2], 'base64')
  if (bytes.length > MAX_FOTO) throw new ErrorTrae('La foto es demasiado pesada.')
  const esWebp = bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP'
  const esJpeg = bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (!(m[1] === 'webp' ? esWebp : esJpeg)) throw new ErrorTrae('La foto debe ser una imagen.')
  const archivo = `${fila.id}.${m[1] === 'webp' ? 'webp' : 'jpg'}`
  writeFileSync(join(CARPETA_FOTOS, archivo), bytes)
  const ruta = `/api/fotos/${archivo}?v=${Date.now().toString(36)}`
  db.prepare(`UPDATE ${tabla} SET foto = ? WHERE id = ?`).run(ruta, fila.id)
  return ruta
}

export function guardarConfig(usuario, cambios = {}) {
  if (usuario?.rol !== 'admin') throw new ErrorTrae('No tienes permiso', 403)
  const v = {}
  if (cambios.tarifaDomicilio !== undefined) v.tarifa_domicilio = entero({ max: 100000 })(cambios.tarifaDomicilio)
  if (cambios.whatsappTrae !== undefined) v.whatsapp_trae = texto(30)(cambios.whatsappTrae)
  if (cambios.ciudad !== undefined) v.ciudad = texto(60)(cambios.ciudad) || 'tu ciudad'
  if (!Object.keys(v).length) return
  db.prepare(`UPDATE config SET ${Object.keys(v).map((c) => `${c} = ?`).join(', ')} WHERE id = 1`).run(...Object.values(v))
}

// Registro de un negocio: crea su comercio pendiente de aprobación.
export function crearComercioPendiente(duenoId, c = {}) {
  db.prepare(`INSERT INTO comercios (id, dueno_id, nombre, categoria, telefono, direccion, activo, creado)
    VALUES (?, ?, ?, ?, ?, ?, 0, ?)`).run(
    nuevoId(), duenoId, texto(120)(c.nombre) || 'Mi negocio', texto(60)(c.categoria) || 'Otros',
    texto(30)(c.telefono), texto(200)(c.direccion), ahora(),
  )
}

// Clave temporal para el dueño de un negocio que olvidó la suya (solo el admin).
// Cierra sus sesiones abiertas; el admin le envía la clave nueva por WhatsApp.
export function restablecerClave(usuario, comercioId) {
  if (usuario?.rol !== 'admin') throw new ErrorTrae('No tienes permiso', 403)
  const c = db.prepare('SELECT dueno_id FROM comercios WHERE id = ?').get(String(comercioId || ''))
  if (!c) throw new ErrorTrae('Negocio no encontrado', 404)
  const u = c.dueno_id && db.prepare('SELECT id, email, rol FROM usuarios WHERE id = ?').get(c.dueno_id)
  if (!u) throw new ErrorTrae('Este negocio no tiene una cuenta propia')
  if (u.rol === 'admin') throw new ErrorTrae('La clave de un administrador se cambia desde el servidor')
  const letras = 'abcdefghjkmnpqrstuvwxyz23456789'
  const clave = Array.from({ length: 8 }, () => letras[randomInt(letras.length)]).join('')
  transaccion(() => {
    db.prepare('UPDATE usuarios SET hash = ? WHERE id = ?').run(cifrar(clave), u.id)
    db.prepare('DELETE FROM sesiones WHERE usuario_id = ?').run(u.id)
  })
  return { email: u.email, clave }
}
