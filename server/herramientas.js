// Tareas de administración del servidor:
//   npm run admin -- correo@ejemplo.com contraseña "Nombre"   → crea (o actualiza) una cuenta de administrador
//   npm run sembrar                                            → carga negocios, productos y promos de ejemplo
//   npm run respaldo                                           → guarda un respaldo ahora mismo
import { db, nuevoId, ahora, respaldar } from './basedatos.js'
import { cifrar, crearUsuario } from './auth.js'
import { demoEstado } from '../src/lib/demo.js'

const [, , tarea, ...args] = process.argv

if (tarea === 'admin') {
  const [email, password, nombre = 'Administración TRÁE'] = args
  if (!email || !password) {
    console.log('Uso: npm run admin -- correo@ejemplo.com contraseña "Nombre"')
    process.exit(1)
  }
  const existe = db.prepare('SELECT id FROM usuarios WHERE email = ?').get(email.trim().toLowerCase())
  if (existe) {
    if (password.length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres.')
    db.prepare("UPDATE usuarios SET rol = 'admin', hash = ?, nombre = ? WHERE id = ?").run(cifrar(password), nombre, existe.id)
    console.log('Cuenta actualizada como administrador:', email)
  } else {
    crearUsuario({ email, password, nombre, rol: 'admin' })
    console.log('Administrador creado:', email)
  }
} else if (tarea === 'sembrar') {
  if (db.prepare('SELECT COUNT(*) n FROM comercios').get().n > 0) {
    console.log('Ya hay negocios en la base de datos; no se cargó nada.')
    process.exit(0)
  }
  const ids = new Map()
  const { comercios, productos, domiciliarios, promociones, cupones } = demoEstado
  for (const c of comercios) {
    const id = nuevoId()
    ids.set(c.id, id)
    db.prepare(`INSERT INTO comercios (id, nombre, categoria, emoji, descripcion, telefono, direccion, abierto, activo, comision,
      tiempo_min, tiempo_max, pedido_minimo, nequi, daviplata, creado) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)`).run(
      id, c.nombre, c.categoria, c.emoji, c.descripcion, c.telefono, c.direccion, c.abierto ? 1 : 0, c.comision,
      c.tiempoMin ?? 25, c.tiempoMax ?? 40, c.pedidoMinimo ?? 0, c.nequi ?? '', c.daviplata ?? '', ahora(),
    )
  }
  for (const p of productos) {
    db.prepare('INSERT INTO productos (id, comercio_id, nombre, descripcion, precio, precio_antes, activo, creado) VALUES (?, ?, ?, ?, ?, ?, 1, ?)')
      .run(nuevoId(), ids.get(p.comercioId), p.nombre, p.descripcion || '', p.precio, p.precioAntes ?? null, ahora())
  }
  for (const d of domiciliarios) {
    db.prepare('INSERT INTO domiciliarios (id, nombre, telefono, disponible, activo) VALUES (?, ?, ?, ?, 1)').run(nuevoId(), d.nombre, d.telefono, d.disponible ? 1 : 0)
  }
  for (const p of promociones) {
    db.prepare('INSERT INTO promociones (id, comercio_id, titulo, descripcion, etiqueta, color, activo, orden) VALUES (?, ?, ?, ?, ?, ?, 1, ?)')
      .run(nuevoId(), p.comercioId ? ids.get(p.comercioId) : null, p.titulo, p.descripcion, p.etiqueta, p.color, p.orden)
  }
  for (const k of cupones) {
    db.prepare(`INSERT INTO cupones (id, codigo, descripcion, tipo, valor, comercio_id, minimo, usos_max, usos_por_cliente, asume, publico, activo, hasta, creado)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)`).run(
      nuevoId(), k.codigo, k.descripcion, k.tipo, k.valor, k.comercioId ? ids.get(k.comercioId) : null, k.minimo,
      k.usosMax ?? null, k.usosPorCliente, k.asume, k.publico ? 1 : 0, k.hasta ?? null, ahora(),
    )
  }
  console.log(`Cargados: ${comercios.length} negocios, ${productos.length} productos, ${promociones.length} promociones, ${cupones.length} cupones.`)
} else if (tarea === 'respaldo') {
  console.log('Respaldo guardado en', respaldar())
} else {
  console.log('Tareas: admin, sembrar, respaldo')
}
