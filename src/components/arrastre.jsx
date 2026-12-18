// Pieza visual del arrastre: el "fantasma" que sigue al dedo hasta el carrito.
import { createPortal } from 'react-dom'
import { useArrastre } from '../lib/arrastre'

// Lo que se ve mientras se arrastra un producto (se monta una sola vez en la app).
export function FantasmaArrastre() {
  const { arrastrando, x, y, sobreDestino } = useArrastre()
  if (!arrastrando) return null
  return createPortal(
    <div className="pointer-events-none fixed inset-0 z-[70]">
      <div
        className={`absolute grid size-20 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-3xl bg-white text-5xl shadow-elevada ring-4 transition-[transform,box-shadow] duration-150 ${
          sobreDestino ? 'scale-75 ring-trae-verde' : 'rotate-6 scale-110 ring-trae-amarillo'
        }`}
        style={{ left: x, top: y }}
      >
        {arrastrando.emoji}
      </div>
      <p
        className="absolute -translate-x-1/2 whitespace-nowrap rounded-full bg-trae-azul px-3 py-1 text-xs font-extrabold text-white shadow-elevada"
        style={{ left: x, top: y + 52 }}
      >
        {sobreDestino ? 'Suelta para agregar' : `Llévalo al carrito`}
      </p>
    </div>,
    document.body,
  )
}
