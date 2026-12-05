import { Link } from 'react-router-dom'
import { ChevronRight, Receipt } from 'lucide-react'
import { usePedidosCliente } from '../../lib/db'
import { ACTIVOS, ESTADOS, hora, pesos } from '../../lib/constants'
import { EstadoBadge, Esqueleto, Progreso, Vacio } from '../../components/ui'
import { ChiguiroTrae } from '../../components/ilustraciones'

// Sin registro: el historial del cliente se recuerda en este dispositivo.
const KEY = 'trae_mis_pedidos'
export const leerMisPedidos = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || []
  } catch {
    return []
  }
}
export const guardarMiPedido = (id) => {
  try {
    localStorage.setItem(KEY, JSON.stringify([id, ...leerMisPedidos().filter((x) => x !== id)].slice(0, 50)))
  } catch {}
}

export default function MisPedidos() {
  const { pedidos, cargando, error } = usePedidosCliente(leerMisPedidos(), 15000)
  const activos = pedidos.filter((p) => ACTIVOS.includes(p.estado))
  const anteriores = pedidos.filter((p) => !ACTIVOS.includes(p.estado))

  return (
    <div className="mx-auto max-w-2xl">
      <h1 className="mb-4 text-2xl font-black">Mis pedidos</h1>
      {error && <p className="mb-3 rounded-2xl bg-red-50 p-3 text-sm font-semibold text-red-800">{error}</p>}
      {cargando && <div className="space-y-3">{[1, 2].map((k) => <Esqueleto key={k} className="h-24 rounded-3xl" />)}</div>}
      {!cargando && !pedidos.length && (
        <Vacio ilustracion={<ChiguiroTrae />} titulo="Todo tranquilo por aquí" accion={<Link to="/" className="btn-verde">Hacer mi primer pedido</Link>}>
          Aún no tienes pedidos. Los que hagas desde este celular aparecerán aquí.
        </Vacio>
      )}

      {activos.length > 0 && (
        <section className="mb-6 space-y-3">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-suave">En curso</h2>
          {activos.map((p) => (
            <Link key={p.id} to={`/pedido/${p.id}`} className="card block animate-entrar p-4 ring-2 ring-trae-amarillo transition hover:shadow-elevada">
              <div className="mb-3 flex items-center gap-3">
                <span className="text-3xl">{p.comercio.emoji}</span>
                <div className="flex-1">
                  <p className="font-extrabold">{p.comercio.nombre}</p>
                  <p className="text-sm font-bold text-trae-verde-oscuro">{ESTADOS[p.estado].label}</p>
                </div>
                <ChevronRight className="size-5 text-suave" />
              </div>
              <Progreso estado={p.estado} />
            </Link>
          ))}
        </section>
      )}

      {anteriores.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-extrabold uppercase tracking-wide text-suave">Anteriores</h2>
          {anteriores.map((p) => (
            <Link key={p.id} to={`/pedido/${p.id}`} className="card flex items-center gap-3 p-3 transition hover:shadow-elevada">
              <span className="text-3xl">{p.comercio.emoji}</span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-extrabold">{p.comercio.nombre}</p>
                <p className="text-xs font-semibold text-suave">{p.codigo} · {hora(p.creado)} · {pesos(p.total)}</p>
              </div>
              <EstadoBadge estado={p.estado} />
            </Link>
          ))}
        </section>
      )}
    </div>
  )
}
