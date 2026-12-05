// Fila horizontal que se puede arrastrar con el mouse (con inercia), con bordes
// difuminados cuando hay más contenido y flechas en computador.
// En celular se usa el deslizamiento nativo con el dedo.
import { useCallback, useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export default function Carrusel({ children, className = '', flechas = true }) {
  const ref = useRef(null)
  const [bordes, setBordes] = useState({ izq: false, der: false })
  const a = useRef({ activo: false, movido: false, reciente: false, raf: 0 })

  const medir = useCallback(() => {
    const el = ref.current
    if (!el) return
    setBordes({ izq: el.scrollLeft > 4, der: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 })
  }, [])

  useEffect(() => {
    const el = ref.current
    medir()
    el.addEventListener('scroll', medir, { passive: true })
    const ro = new ResizeObserver(medir)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', medir)
      ro.disconnect()
      cancelAnimationFrame(a.current.raf)
    }
  }, [medir])

  const soltarSnap = (el) => {
    el.style.scrollSnapType = ''
    el.style.cursor = ''
  }

  const onPointerDown = (e) => {
    if (e.pointerType !== 'mouse' || e.button !== 0) return
    const el = ref.current
    cancelAnimationFrame(a.current.raf)
    a.current = { ...a.current, activo: true, movido: false, x0: e.clientX, scroll0: el.scrollLeft, ultimoX: e.clientX, ultimoT: performance.now(), vel: 0 }
  }

  const onPointerMove = (e) => {
    const s = a.current
    if (!s.activo) return
    const el = ref.current
    const dx = e.clientX - s.x0
    if (!s.movido && Math.abs(dx) > 5) {
      s.movido = true
      el.setPointerCapture?.(e.pointerId)
      el.style.scrollSnapType = 'none' // el "imán" se desactiva mientras se arrastra
      el.style.cursor = 'grabbing'
    }
    if (!s.movido) return
    el.scrollLeft = s.scroll0 - dx
    const ahora = performance.now()
    s.vel = (e.clientX - s.ultimoX) / Math.max(ahora - s.ultimoT, 1)
    s.ultimoX = e.clientX
    s.ultimoT = ahora
  }

  const onPointerUp = () => {
    const s = a.current
    if (!s.activo) return
    s.activo = false
    const el = ref.current
    if (!s.movido) return soltarSnap(el)
    // Evita que soltar el arrastre "haga clic" en la tarjeta
    s.reciente = true
    setTimeout(() => (s.reciente = false), 60)
    // Inercia: sigue deslizando y frena suave
    let v = -s.vel * 16
    const paso = () => {
      el.scrollLeft += v
      v *= 0.93
      if (Math.abs(v) > 0.4) s.raf = requestAnimationFrame(paso)
      else soltarSnap(el)
    }
    s.raf = requestAnimationFrame(paso)
  }

  const mover = (dir) => ref.current.scrollBy({ left: dir * ref.current.clientWidth * 0.8, behavior: 'smooth' })
  const mascara = `linear-gradient(to right, ${bordes.izq ? 'transparent' : '#000'} 0, #000 48px, #000 calc(100% - 48px), ${bordes.der ? 'transparent' : '#000'} 100%)`

  return (
    <div className="group/carrusel relative">
      <div
        ref={ref}
        className={`sin-scroll flex overflow-x-auto md:cursor-grab ${className}`}
        style={{ maskImage: mascara, WebkitMaskImage: mascara }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDragStartCapture={(e) => e.preventDefault()}
        onClickCapture={(e) => {
          if (a.current.reciente) {
            e.preventDefault()
            e.stopPropagation()
          }
        }}
      >
        {children}
      </div>
      {flechas && (
        <>
          <Flecha lado="izq" visible={bordes.izq} onClick={() => mover(-1)} />
          <Flecha lado="der" visible={bordes.der} onClick={() => mover(1)} />
        </>
      )}
    </div>
  )
}

function Flecha({ lado, visible, onClick }) {
  const Icono = lado === 'izq' ? ChevronLeft : ChevronRight
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={lado === 'izq' ? 'Ver anteriores' : 'Ver más'}
      tabIndex={visible ? 0 : -1}
      className={`absolute top-1/2 z-10 hidden size-11 -translate-y-1/2 place-items-center rounded-full bg-white text-trae-azul shadow-elevada ring-1 ring-black/5 transition hover:scale-105 md:grid ${
        lado === 'izq' ? '-left-3' : '-right-3'
      } ${visible ? 'opacity-0 group-hover/carrusel:opacity-100' : 'pointer-events-none opacity-0'}`}
    >
      <Icono className="size-5" strokeWidth={2.6} />
    </button>
  )
}
