// Carga la validación de celular del servidor sin tocar la base de datos real:
// reglas.js abre SQLite al importarse, así que se apunta a una carpeta temporal.
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const carpeta = mkdtempSync(join(tmpdir(), 'trae-unidad-'))
process.env.TRAE_DATOS = carpeta
const reglas = await import('../server/reglas.js')
const { db } = await import('../server/basedatos.js')
process.on('exit', () => {
  db.close()
  rmSync(carpeta, { recursive: true, force: true })
})

export const { normalizarCelular } = reglas
