import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bike, Check, ChevronRight, MapPin, Receipt, Store, TicketPercent, Trash2, UserRound } from 'lucide-react'
import { useDB } from '../../lib/db'
import { vigente, whatsapp } from '../../lib/constants'
import { quitarCuponLocal, useMisCupones, usarCupon } from '../../lib/cupones'
import { Franja } from '../../components/ui'
import { BordeOnda } from '../../components/ilustraciones'
import { CuponTicket } from '../../components/promo'
import { leerMisPedidos } from './MisPedidos'

// Sin cuentas: el "perfil" vive en este celular (datos de entrega y cupones).
const DATOS_KEY = 'trae_datos_cliente'
const leerDatos = () => {
  try {
    return JSON.parse(localStorage.getItem(DATOS_KEY)) || {}
  } catch {
    return {}
  }
}

export default function Perfil() {
  const db = useDB()
  const [datos, setDatos] = useState(() => ({ nombre: '', telefono: '', direccion: '', referencia: '', ...leerDatos() }))
  const [guardado, setGuardado] = useState(false)
  const { guardados, activo } = useMisCupones()
  const nPedidos = leerMisPedidos().length

  // Cupones: los que guardó el cliente + los públicos vigentes.
  const publicos = db.cupones.filter((k) => k.publico && vigente(k))
  const codigos = [...new Set([...guardados, ...publicos.map((k) => k.codigo)])]
  const cupones = codigos.map((c) => ({ codigo: c, info: db.cupones.find((k) => k.codigo === c) }))

  const set = (k) => (e) => {
    setDatos({ ...datos, [k]: e.target.value })
    setGuardado(false)
  }
  const guardar = (e) => {
    e.preventDefault()
    try {
      localStorage.setItem(DATOS_KEY, JSON.stringify({ ...leerDatos(), ...datos }))
    } catch {}
    setGuardado(true)
  }

  return (
    <div className="mx-auto max-w-2xl">
      <Franja className="overflow-hidden bg-trae-azul pb-12 pt-4 text-white">
        <div className="flex items-center gap-4">
          <span className="grid size-16 place-items-center rounded-full bg-trae-amarillo text-2xl font-black text-trae-azul">
            {datos.nombre ? datos.nombre.trim()[0].toUpperCase() : <UserRound className="size-8" />}
          </span>
          <div>
            <p className="text-sm font-bold text-white/70">Hola,</p>
            <h1 className="text-2xl font-black leading-tight">{datos.nombre || 'vecino de ' + db.config.ciudad}</h1>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <Link to="/mis-pedidos" className="rounded-2xl bg-white/10 p-3 transition hover:bg-white/15">
            <Receipt className="mb-1 size-5 text-trae-amarillo" />
            <p className="text-2xl font-black">{nPedidos}</p>
            <p className="text-xs font-bold text-white/70">pedidos hechos</p>
          </Link>
          <a href="#cupones" className="rounded-2xl bg-white/10 p-3 transition hover:bg-white/15">
            <TicketPercent className="mb-1 size-5 text-trae-amarillo" />
            <p className="text-2xl font-black">{cupones.filter((c) => c.info && vigente(c.info)).length}</p>
            <p className="text-xs font-bold text-white/70">cupones para usar</p>
          </a>
        </div>
        <BordeOnda className="pointer-events-none absolute -bottom-12 left-1/2 w-screen -translate-x-1/2" />
      </Franja>

      {/* Cupones */}
      <section id="cupones" className="mb-6 scroll-mt-24">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="flex items-center gap-1.5 text-lg font-black"><TicketPercent className="size-5" /> Mis cupones</h2>
          <Link to="/promos" className="text-sm font-extrabold text-trae-verde-oscuro">Ver promociones</Link>
        </div>
        {!cupones.length && <p className="card p-5 text-sm text-suave">Aún no tienes cupones. Revisa la sección de promociones.</p>}
        <div className="space-y-3">
          {cupones.map(({ codigo, info }) =>
            info ? (
              <CuponTicket
                key={codigo}
                cupon={info}
                comercio={db.comercios.find((c) => c.id === info.comercioId)}
                apagado={!vigente(info)}
                accion={
                  <div className="flex shrink-0 flex-col items-center gap-1">
                    <button onClick={() => usarCupon(activo === codigo ? null : codigo)} className={`btn-sm ${activo === codigo ? 'btn-verde' : 'btn-azul'}`}>
                      {activo === codigo ? <><Check className="size-4" /> Activo</> : 'Usar'}
                    </button>
                    {guardados.includes(codigo) && (
                      <button onClick={() => quitarCuponLocal(codigo)} className="btn-icono size-8 text-suave hover:bg-fondo" aria-label={`Quitar ${codigo}`}>
                        <Trash2 className="size-4" />
                      </button>
                    )}
                  </div>
                }
              />
            ) : (
              // Código privado (no aparece en la lista pública): se valida al pagar.
              <div key={codigo} className="card flex items-center gap-3 p-4">
                <TicketPercent className="size-6 text-suave" />
                <div className="flex-1">
                  <p className="font-mono font-black tracking-wider">{codigo}</p>
                  <p className="text-xs text-suave">Código guardado · se revisa al finalizar tu pedido</p>
                </div>
                <button onClick={() => usarCupon(activo === codigo ? null : codigo)} className={`btn-sm ${activo === codigo ? 'btn-verde' : 'btn-azul'}`}>
                  {activo === codigo ? 'Activo' : 'Usar'}
                </button>
                <button onClick={() => quitarCuponLocal(codigo)} className="btn-icono size-8 text-suave" aria-label={`Quitar ${codigo}`}><Trash2 className="size-4" /></button>
              </div>
            ),
          )}
        </div>
      </section>

      {/* Datos de entrega */}
      <section className="mb-6">
        <h2 className="mb-3 flex items-center gap-1.5 text-lg font-black"><MapPin className="size-5" /> Mis datos de entrega</h2>
        <form onSubmit={guardar} className="card grid gap-3 p-5 sm:grid-cols-2">
          <input className="input" placeholder="Nombre" value={datos.nombre} onChange={set('nombre')} autoComplete="name" aria-label="Nombre" />
          <input className="input" placeholder="Celular (WhatsApp)" inputMode="tel" value={datos.telefono} onChange={set('telefono')} autoComplete="tel" aria-label="Celular" />
          <input className="input sm:col-span-2" placeholder="Dirección" value={datos.direccion} onChange={set('direccion')} autoComplete="street-address" aria-label="Dirección" />
          <input className="input sm:col-span-2" placeholder="Punto de referencia" value={datos.referencia} onChange={set('referencia')} aria-label="Punto de referencia" />
          <button className="btn-verde sm:col-span-2">{guardado ? <><Check className="size-5" /> Guardado</> : 'Guardar mis datos'}</button>
          <p className="text-xs text-suave sm:col-span-2">Se guardan solo en este celular y se llenan solos al pedir. No necesitas crear cuenta.</p>
        </form>
      </section>

      {/* Más */}
      <section className="card divide-y divide-linea overflow-hidden">
        <Fila to="/mis-pedidos" icono={Receipt} titulo="Mis pedidos" texto="Seguimiento e historial" />
        <Fila to="/comercio" icono={Store} titulo="¿Tienes un negocio?" texto="Vende con TRÁE" />
        <Fila href={whatsapp(db.config.whatsappTrae, 'Hola, quiero trabajar como domiciliario con TRÁE')} icono={Bike} titulo="Trabaja como domiciliario" texto="Escríbenos por WhatsApp" />
      </section>
    </div>
  )
}

function Fila({ to, href, icono: Icono, titulo, texto }) {
  const contenido = (
    <>
      <span className="grid size-10 place-items-center rounded-xl bg-trae-amarillo-claro"><Icono className="size-5" /></span>
      <div className="flex-1">
        <p className="font-extrabold">{titulo}</p>
        <p className="text-xs text-suave">{texto}</p>
      </div>
      <ChevronRight className="size-5 text-suave" />
    </>
  )
  const cls = 'flex items-center gap-3 p-4 transition hover:bg-fondo'
  return to ? <Link to={to} className={cls}>{contenido}</Link> : <a href={href} target="_blank" rel="noreferrer" className={cls}>{contenido}</a>
}
