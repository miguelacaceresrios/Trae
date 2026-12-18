// Base de datos de TRÁE: un archivo SQLite (server/datos/trae.db).
// Usa el SQLite que ya trae Node 22 (node:sqlite), sin dependencias externas.
import { DatabaseSync } from 'node:sqlite'
import { appendFileSync, copyFileSync, mkdirSync, readdirSync, rmSync, statSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const AQUI = dirname(fileURLToPath(import.meta.url))
export const CARPETA_DATOS = process.env.TRAE_DATOS || join(AQUI, 'datos')
export const CARPETA_RESPALDOS = join(CARPETA_DATOS, 'respaldos')
export const CARPETA_REGISTROS = join(CARPETA_DATOS, 'registros')
export const CARPETA_FOTOS = join(CARPETA_DATOS, 'fotos')
// Copia extra de cada respaldo fuera del disco del servidor (ej: carpeta de Google Drive o una USB).
export const CARPETA_COPIA = process.env.TRAE_RESPALDO_COPIA || ''
mkdirSync(CARPETA_RESPALDOS, { recursive: true })
mkdirSync(CARPETA_REGISTROS, { recursive: true })
mkdirSync(CARPETA_FOTOS, { recursive: true })

export const db = new DatabaseSync(process.env.TRAE_DB || join(CARPETA_DATOS, 'trae.db'))
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;')

db.exec(`
  CREATE TABLE IF NOT EXISTS config (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    tarifa_domicilio INTEGER NOT NULL DEFAULT 4000,
    whatsapp_trae TEXT NOT NULL DEFAULT '',
    ciudad TEXT NOT NULL DEFAULT 'tu ciudad',
    consecutivo INTEGER NOT NULL DEFAULT 1000
  );
  INSERT OR IGNORE INTO config (id) VALUES (1);

  CREATE TABLE IF NOT EXISTS usuarios (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    hash TEXT NOT NULL,
    nombre TEXT NOT NULL DEFAULT '',
    telefono TEXT,
    rol TEXT NOT NULL CHECK (rol IN ('cliente', 'comercio', 'domiciliario', 'admin')),
    creado TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS sesiones (
    token TEXT PRIMARY KEY,
    usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    expira TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS comercios (
    id TEXT PRIMARY KEY,
    dueno_id TEXT REFERENCES usuarios(id) ON DELETE SET NULL,
    nombre TEXT NOT NULL,
    categoria TEXT NOT NULL DEFAULT 'Otros',
    emoji TEXT NOT NULL DEFAULT '🏪',
    descripcion TEXT NOT NULL DEFAULT '',
    telefono TEXT NOT NULL DEFAULT '',
    direccion TEXT NOT NULL DEFAULT '',
    abierto INTEGER NOT NULL DEFAULT 1,
    activo INTEGER NOT NULL DEFAULT 0,
    comision REAL NOT NULL DEFAULT 8,
    creado TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS productos (
    id TEXT PRIMARY KEY,
    comercio_id TEXT NOT NULL REFERENCES comercios(id) ON DELETE CASCADE,
    nombre TEXT NOT NULL,
    descripcion TEXT NOT NULL DEFAULT '',
    precio INTEGER NOT NULL CHECK (precio >= 0),
    precio_antes INTEGER,
    activo INTEGER NOT NULL DEFAULT 1,
    creado TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS domiciliarios (
    id TEXT PRIMARY KEY,
    nombre TEXT NOT NULL,
    telefono TEXT NOT NULL,
    disponible INTEGER NOT NULL DEFAULT 1,
    activo INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS promociones (
    id TEXT PRIMARY KEY,
    comercio_id TEXT REFERENCES comercios(id) ON DELETE CASCADE,
    titulo TEXT NOT NULL,
    descripcion TEXT NOT NULL DEFAULT '',
    etiqueta TEXT NOT NULL DEFAULT '',
    color TEXT NOT NULL DEFAULT 'verde',
    activo INTEGER NOT NULL DEFAULT 1,
    desde TEXT,
    hasta TEXT,
    orden INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS cupones (
    id TEXT PRIMARY KEY,
    codigo TEXT NOT NULL UNIQUE,
    descripcion TEXT NOT NULL DEFAULT '',
    tipo TEXT NOT NULL CHECK (tipo IN ('porcentaje', 'valor', 'domicilio')),
    valor INTEGER NOT NULL DEFAULT 0,
    comercio_id TEXT REFERENCES comercios(id) ON DELETE CASCADE,
    minimo INTEGER NOT NULL DEFAULT 0,
    usos_max INTEGER,
    usos_por_cliente INTEGER NOT NULL DEFAULT 1,
    asume TEXT NOT NULL DEFAULT 'trae' CHECK (asume IN ('trae', 'comercio')),
    publico INTEGER NOT NULL DEFAULT 1,
    activo INTEGER NOT NULL DEFAULT 1,
    desde TEXT,
    hasta TEXT,
    creado TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS pedidos (
    id TEXT PRIMARY KEY,
    codigo TEXT NOT NULL UNIQUE,
    comercio_id TEXT NOT NULL REFERENCES comercios(id),
    cliente_nombre TEXT NOT NULL,
    cliente_telefono TEXT NOT NULL,
    direccion TEXT NOT NULL,
    referencia TEXT NOT NULL DEFAULT '',
    pago TEXT NOT NULL,
    notas TEXT NOT NULL DEFAULT '',
    items TEXT NOT NULL,          -- JSON: [{productoId, nombre, precio, cantidad}]
    subtotal INTEGER NOT NULL,
    domicilio INTEGER NOT NULL,
    descuento INTEGER NOT NULL DEFAULT 0,
    total INTEGER NOT NULL,
    comision_pct REAL NOT NULL,
    comision INTEGER NOT NULL,
    cupon_codigo TEXT,
    cupon_asume TEXT,
    domiciliario_id TEXT REFERENCES domiciliarios(id) ON DELETE SET NULL,
    estado TEXT NOT NULL DEFAULT 'realizado',
    historial TEXT NOT NULL,      -- JSON: [{estado, at}]
    acepto_politica TEXT NOT NULL,
    creado TEXT NOT NULL
  );
  CREATE INDEX IF NOT EXISTS pedidos_comercio ON pedidos (comercio_id, creado DESC);
  CREATE INDEX IF NOT EXISTS pedidos_telefono ON pedidos (cliente_telefono, creado DESC);
  CREATE INDEX IF NOT EXISTS pedidos_cupon ON pedidos (cupon_codigo);
`)

// Migraciones: columnas nuevas en bases de datos que ya existen.
const columnas = (tabla) => db.prepare(`PRAGMA table_info(${tabla})`).all().map((c) => c.name)
function asegurarColumna(tabla, columna, definicion) {
  if (!columnas(tabla).includes(columna)) db.exec(`ALTER TABLE ${tabla} ADD COLUMN ${columna} ${definicion}`)
}
asegurarColumna('comercios', 'tiempo_min', 'INTEGER NOT NULL DEFAULT 25')
asegurarColumna('comercios', 'tiempo_max', 'INTEGER NOT NULL DEFAULT 40')
asegurarColumna('comercios', 'pedido_minimo', 'INTEGER NOT NULL DEFAULT 0')
asegurarColumna('comercios', 'nequi', "TEXT NOT NULL DEFAULT ''")
asegurarColumna('comercios', 'daviplata', "TEXT NOT NULL DEFAULT ''")
asegurarColumna('comercios', 'foto', "TEXT NOT NULL DEFAULT ''")
asegurarColumna('productos', 'foto', "TEXT NOT NULL DEFAULT ''")
asegurarColumna('pedidos', 'lat', 'REAL')
asegurarColumna('pedidos', 'lng', 'REAL')

export const ahora = () => new Date().toISOString()
export const nuevoId = () => crypto.randomUUID()

// Ejecuta varias operaciones como una sola (todo o nada).
export function transaccion(fn) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const r = fn()
    db.exec('COMMIT')
    return r
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}

// Deja solo los `n` archivos más recientes que empiezan por `prefijo` en `carpeta`.
function podar(carpeta, prefijo, extension, n) {
  readdirSync(carpeta)
    .filter((f) => f.startsWith(prefijo) && f.endsWith(extension))
    .map((f) => ({ f, t: statSync(join(carpeta, f)).mtimeMs }))
    .sort((a, b) => b.t - a.t)
    .slice(n)
    .forEach(({ f }) => rmSync(join(carpeta, f), { force: true }))
}

// Respaldo: copia consistente del archivo. Guarda los últimos 14 días,
// y si hay carpeta de copia configurada, también los deja allá.
export function respaldar() {
  const dia = new Date().toISOString().slice(0, 10)
  const destino = join(CARPETA_RESPALDOS, `trae-${dia}.db`)
  rmSync(destino, { force: true })
  db.exec(`VACUUM INTO '${destino.replace(/'/g, "''")}'`)
  podar(CARPETA_RESPALDOS, 'trae-', '.db', 14)
  if (CARPETA_COPIA) {
    try {
      mkdirSync(CARPETA_COPIA, { recursive: true })
      copyFileSync(destino, join(CARPETA_COPIA, `trae-${dia}.db`))
      podar(CARPETA_COPIA, 'trae-', '.db', 14)
    } catch (e) {
      registrarError('copia de respaldo', e)
    }
  }
  return destino
}

// Registro de errores: un archivo por día en datos/registros, guardando 30 días.
export function registrarError(donde, e) {
  const momento = new Date().toISOString()
  console.error(momento, donde, e)
  try {
    const linea = `${momento} [${donde}] ${e?.stack || e}\n`
    appendFileSync(join(CARPETA_REGISTROS, `errores-${momento.slice(0, 10)}.log`), linea)
    podar(CARPETA_REGISTROS, 'errores-', '.log', 30)
  } catch {}
}
