// Avisos (toasts) y confirmaciones propias, en lugar de alert()/confirm().
import { useSyncExternalStore } from 'react'

let state = { toasts: [], confirmacion: null }
const listeners = new Set()
const set = (patch) => {
  state = { ...state, ...patch }
  listeners.forEach((l) => l())
}
export const useAvisos = () =>
  useSyncExternalStore((fn) => (listeners.add(fn), () => listeners.delete(fn)), () => state)

let n = 0
export function toast(mensaje, tipo = 'exito') {
  const id = ++n
  set({ toasts: [...state.toasts, { id, mensaje, tipo }].slice(-3) })
  setTimeout(() => set({ toasts: state.toasts.filter((t) => t.id !== id) }), tipo === 'error' ? 5000 : 2800)
}

// const ok = await confirmar('¿Cancelar?', { detalle, aceptar: 'Sí, cancelar', peligro: true })
export function confirmar(titulo, { detalle = '', aceptar = 'Aceptar', cancelar = 'Volver', peligro = false } = {}) {
  return new Promise((resolve) => {
    set({
      confirmacion: {
        titulo, detalle, aceptar, cancelar, peligro,
        responder: (valor) => {
          set({ confirmacion: null })
          resolve(valor)
        },
      },
    })
  })
}
