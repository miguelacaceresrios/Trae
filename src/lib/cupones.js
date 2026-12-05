// Cupones del cliente guardados en su celular (no hay cuentas).
import { useSyncExternalStore } from 'react'

const GUARDADOS = 'trae_cupones'
const ACTIVO = 'trae_cupon_activo'

const leer = (k, def) => {
  try {
    return JSON.parse(localStorage.getItem(k)) ?? def
  } catch {
    return def
  }
}
const escribir = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v))
  } catch {}
}

let estado = { guardados: leer(GUARDADOS, []), activo: leer(ACTIVO, null) }
const oyentes = new Set()
const emitir = () => oyentes.forEach((l) => l())
export const useMisCupones = () =>
  useSyncExternalStore((fn) => (oyentes.add(fn), () => oyentes.delete(fn)), () => estado)

export function guardarCuponLocal(codigo) {
  const c = codigo.trim().toUpperCase()
  if (!c || estado.guardados.includes(c)) return
  estado = { ...estado, guardados: [c, ...estado.guardados].slice(0, 20) }
  escribir(GUARDADOS, estado.guardados)
  emitir()
}

export function quitarCuponLocal(codigo) {
  estado = { ...estado, guardados: estado.guardados.filter((x) => x !== codigo), activo: estado.activo === codigo ? null : estado.activo }
  escribir(GUARDADOS, estado.guardados)
  escribir(ACTIVO, estado.activo)
  emitir()
}

// El cupón que el cliente eligió usar en su próximo pedido.
export function usarCupon(codigo) {
  const c = codigo ? codigo.trim().toUpperCase() : null
  if (c) guardarCuponLocal(c)
  estado = { ...estado, activo: c }
  escribir(ACTIVO, c)
  emitir()
}
