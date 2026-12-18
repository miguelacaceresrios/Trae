import { useState } from 'react'
import { Check, Flame, Megaphone, TicketPercent } from 'lucide-react'
import { useDB } from '../../lib/db'
import { enPromo, vigente } from '../../lib/constants'
import { useMisCupones, usarCupon } from '../../lib/cupones'
import { Franja, Vacio } from '../../components/ui'
import { BordeOnda } from '../../components/ilustraciones'
import { BotonCopiar, CuponTicket, ProductoMini, PromoBanner } from '../../components/promo'

export default function Promos() {
  const db = useDB()
  const { activo } = useMisCupones()
  const comercios = db.comercios.filter((c) => c.activo)
  const promos = db.promociones.filter(vigente).filter((p) => !p.comercioId || comercios.some((c) => c.id === p.comercioId))
  const ofertas = db.productos.filter((p) => p.activo && enPromo(p) && comercios.some((c) => c.id === p.comercioId))
  const cupones = db.cupones.filter((k) => k.publico && vigente(k))
  const nada = !promos.length && !ofertas.length && !cupones.length

  return (
    <>
      <Franja className="overflow-hidden bg-gradient-to-br from-red-500 to-red-700 pb-12 pt-3 text-white">
        <p className="flex items-center gap-1.5 text-sm font-extrabold text-white/80"><Flame className="size-4" /> Solo en TRÁE</p>
        <h1 className="text-3xl font-black leading-tight">Promociones</h1>
        <p className="mt-1 text-sm font-semibold text-white/85">Ofertas de los negocios de {db.config.ciudad} y cupones para ahorrar en tu pedido.</p>
        <BordeOnda className="pointer-events-none absolute -bottom-12 left-1/2 w-screen -translate-x-1/2" />
      </Franja>

      {nada && <Vacio icono={Megaphone} titulo="Pronto habrá promociones">Estamos cuadrando ofertas con los negocios. ¡Vuelve en unos días!</Vacio>}

      {cupones.length > 0 && (
        <section className="mb-7">
          <h2 className="mb-3 flex items-center gap-1.5 text-lg font-black"><TicketPercent className="size-5" /> Cupones</h2>
          <div className="grid gap-3 md:grid-cols-2">
            {cupones.map((k) => (
              <CuponTicket
                key={k.id}
                cupon={k}
                comercio={comercios.find((c) => c.id === k.comercioId)}
                accion={
                  <div className="flex shrink-0 flex-col items-center gap-1">
                    <button
                      onClick={() => usarCupon(activo === k.codigo ? null : k.codigo)}
                      className={`btn-sm ${activo === k.codigo ? 'btn-verde' : 'btn-azul'}`}
                    >
                      {activo === k.codigo ? <><Check className="size-4" /> Activo</> : 'Usar'}
                    </button>
                    <BotonCopiar texto={k.codigo} />
                  </div>
                }
              />
            ))}
          </div>
          <p className="mt-2 text-xs text-suave">Toca <b>Usar</b> y el cupón se aplica solo al finalizar tu pedido.</p>
        </section>
      )}

      {promos.length > 0 && (
        <section className="mb-7">
          <h2 className="mb-3 text-lg font-black">Ofertas de los negocios</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {promos.map((p) => <PromoBanner key={p.id} promo={p} comercio={comercios.find((c) => c.id === p.comercioId)} />)}
          </div>
        </section>
      )}

      {ofertas.length > 0 && (
        <section className="mb-7">
          <h2 className="mb-3 flex items-center gap-1.5 text-lg font-black"><Flame className="size-5 text-red-600" /> Productos con descuento</h2>
          <div className="flex flex-wrap gap-3">
            {ofertas.map((p) => <ProductoMini key={p.id} producto={p} comercio={comercios.find((c) => c.id === p.comercioId)} />)}
          </div>
        </section>
      )}

      <CodigoPrivado />
    </>
  )
}

// Para cupones que no aparecen en la lista (volantes, redes, negocios aliados).
function CodigoPrivado() {
  const [codigo, setCodigo] = useState('')
  const [listo, setListo] = useState(false)
  return (
    <section className="card flex flex-col gap-3 p-5 sm:flex-row sm:items-center">
      <div className="flex-1">
        <p className="font-black">¿Te dieron un código?</p>
        <p className="text-sm text-suave">Guárdalo y se aplicará en tu próximo pedido.</p>
      </div>
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault()
          if (!codigo.trim()) return
          usarCupon(codigo)
          setCodigo('')
          setListo(true)
        }}
      >
        <input className="input font-mono uppercase tracking-wider placeholder:font-sans placeholder:normal-case placeholder:tracking-normal sm:w-48" placeholder="Código" value={codigo} onChange={(e) => { setCodigo(e.target.value.toUpperCase()); setListo(false) }} aria-label="Código de cupón" />
        <button className="btn-amarillo shrink-0">{listo ? <Check className="size-5" /> : 'Guardar'}</button>
      </form>
    </section>
  )
}
