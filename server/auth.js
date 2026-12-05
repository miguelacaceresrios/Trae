// Cuentas y sesiones. Las contraseñas se guardan cifradas con scrypt (nunca en texto plano).
import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import { ahora, db, nuevoId } from './basedatos.js'

const DIAS_SESION = 30

export function cifrar(password) {
  const sal = randomBytes(16).toString('hex')
  const hash = scryptSync(password, sal, 64).toString('hex')
  return `${sal}:${hash}`
}

function coincide(password, guardado) {
  const [sal, hash] = String(guardado).split(':')
  if (!sal || !hash) return false
  const a = Buffer.from(hash, 'hex')
  const b = scryptSync(password, sal, 64)
  return a.length === b.length && timingSafeEqual(a, b)
}

export function crearUsuario({ email, password, nombre = '', telefono = null, rol }) {
  if (!/^\S+@\S+\.\S+$/.test(String(email))) throw new ErrorTrae('Escribe un correo válido.')
  if (String(password).length < 6) throw new ErrorTrae('La contraseña debe tener al menos 6 caracteres.')
  if (db.prepare('SELECT 1 FROM usuarios WHERE email = ?').get(email.trim())) throw new ErrorTrae('Ya existe una cuenta con ese correo.')
  const id = nuevoId()
  db.prepare('INSERT INTO usuarios (id, email, hash, nombre, telefono, rol, creado) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    id, email.trim().toLowerCase(), cifrar(password), String(nombre).slice(0, 120), telefono, rol, ahora(),
  )
  return id
}

export function abrirSesion(usuarioId) {
  const token = randomBytes(32).toString('hex')
  const expira = new Date(Date.now() + DIAS_SESION * 864e5).toISOString()
  db.prepare('INSERT INTO sesiones (token, usuario_id, expira) VALUES (?, ?, ?)').run(token, usuarioId, expira)
  return token
}

export function iniciarSesion(email, password) {
  const u = db.prepare('SELECT * FROM usuarios WHERE email = ?').get(String(email || '').trim().toLowerCase())
  if (!u || !coincide(String(password || ''), u.hash)) throw new ErrorTrae('Correo o contraseña incorrectos.', 401)
  return abrirSesion(u.id)
}

export function cerrarSesion(token) {
  if (token) db.prepare('DELETE FROM sesiones WHERE token = ?').run(token)
}

// Usuario dueño del token (o null). Limpia sesiones vencidas de paso.
export function usuarioDe(token) {
  if (!token) return null
  const fila = db.prepare(
    'SELECT u.id, u.email, u.nombre, u.rol, s.expira FROM sesiones s JOIN usuarios u ON u.id = s.usuario_id WHERE s.token = ?',
  ).get(token)
  if (!fila) return null
  if (fila.expira < ahora()) {
    cerrarSesion(token)
    return null
  }
  return { id: fila.id, email: fila.email, nombre: fila.nombre, rol: fila.rol }
}

// Error con mensaje para mostrar al usuario y código HTTP.
export class ErrorTrae extends Error {
  constructor(mensaje, estado = 400) {
    super(mensaje)
    this.estado = estado
  }
}

// Límite simple de intentos por IP (en memoria).
const intentos = new Map()
export function limitar(clave, maximo, ventanaMs) {
  const ahoraMs = Date.now()
  const lista = (intentos.get(clave) || []).filter((t) => ahoraMs - t < ventanaMs)
  if (lista.length >= maximo) throw new ErrorTrae('Demasiados intentos. Espera unos minutos.', 429)
  lista.push(ahoraMs)
  intentos.set(clave, lista)
}
