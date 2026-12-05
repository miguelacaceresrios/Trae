// Arrastrar productos al carrito.
// · Con mouse: se arrastra directamente (después de moverlo unos píxeles).
// · Con el dedo: se mantiene presionado un instante y luego se arrastra
//   (así no se confunde con el gesto de bajar la página).
// Los destinos son los elementos con el atributo data-destino-carrito.
import { useEffect, useRef, useSyncExternalStore } from 'react'

let estado = { arrastrando: null, x: 0, y: 0, sobreDestino: false } // arrastrando: { emoji, etiqueta }
const oyentes = new Set()
const emitir = (patch) => {
  estado = { ...estado, ...patch }
  oyentes.forEach((l) => l())
}
export const useArrastre = () => useSyncExternalStore((fn) => (oyentes.add(fn), () => oyentes.delete(fn)), () => estado)

const destinoEn = (x, y) =>
  [...document.querySelectorAll('[data-destino-carrito]')].find((el) => {
    const r = el.getBoundingClientRect()
    const margen = 24 // un poco de holgura: más fácil de acertar con el dedo
    return r.width && x >= r.left - margen && x <= r.right + margen && y >= r.top - margen && y <= r.bottom + margen
  })

// Devuelve las props para el elemento arrastrable.
export function useArrastrable({ emoji, etiqueta, alSoltar, desactivado }) {
  const ref = useRef(null)
  const info = useRef({ activo: false, timer: null, x0: 0, y0: 0, tipo: 'mouse' })

  // En táctil: mientras se arrastra, se bloquea el scroll de la página.
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const bloquear = (e) => info.current.activo && e.cancelable && e.preventDefault()
    el.addEventListener('touchmove', bloquear, { passive: false })
    return () => el.removeEventListener('touchmove', bloquear)
  }, [])

  const empezar = (x, y) => {
    info.current.activo = true
    navigator.vibrate?.(15)
    emitir({ arrastrando: { emoji, etiqueta }, x, y, sobreDestino: Boolean(destinoEn(x, y)) })
  }

  const terminar = (soltar) => {
    clearTimeout(info.current.timer)
    if (!info.current.activo) return
    info.current.activo = false
    info.current.recienArrastrado = true
    setTimeout(() => (info.current.recienArrastrado = false), 80)
    const sobre = soltar && destinoEn(estado.x, estado.y)
    emitir({ arrastrando: null, sobreDestino: false })
    if (sobre) alSoltar?.()
  }

  if (desactivado) return { ref }

  return {
    ref,
    style: { touchAction: 'manipulation', WebkitTouchCallout: 'none', userSelect: 'none' },
    onContextMenu: (e) => e.preventDefault(),
    onPointerDown: (e) => {
      if (e.button !== 0) return
      if (e.pointerType === 'mouse') e.preventDefault() // sin selección de texto al arrastrar
      info.current = { ...info.current, x0: e.clientX, y0: e.clientY, tipo: e.pointerType, activo: false }
      if (e.pointerType !== 'mouse') {
        info.current.timer = setTimeout(() => empezar(info.current.x0, info.current.y0), 280)
      }
    },
    onPointerMove: (e) => {
      const { x0, y0, tipo, activo } = info.current
      const movido = Math.hypot(e.clientX - x0, e.clientY - y0)
      if (!activo) {
        if (tipo === 'mouse' && e.buttons === 1 && movido > 8) {
          e.currentTarget.setPointerCapture?.(e.pointerId)
          empezar(e.clientX, e.clientY)
        } else if (tipo !== 'mouse' && movido > 10) {
          clearTimeout(info.current.timer) // se movió antes: era scroll, no arrastre
        }
        return
      }
      emitir({ x: e.clientX, y: e.clientY, sobreDestino: Boolean(destinoEn(e.clientX, e.clientY)) })
    },
    onPointerUp: () => terminar(true),
    onPointerCancel: () => terminar(false),
    // Evita que el clic posterior al arrastre abra la ficha del producto.
    onClickCapture: (e) => {
      if (info.current.recienArrastrado) {
        e.stopPropagation()
        e.preventDefault()
      }
    },
  }
}
