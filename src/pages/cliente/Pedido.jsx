import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { Bike, Check, ChevronDown, MapPin, MessageCircle, Phone, Receipt, Smartphone } from 'lucide-react'
import { cancelarPedidoCliente, intentar, useDB, usePedidosCliente } from '../../lib/db'
import { ESTADOS, FLUJO, celularBonito, emojiProducto, pesos, whatsapp } from '../../lib/constants'
import { BotonCopiar } from '../../components/promo'
import { confirmar } from '../../lib/avisos'
import { Esqueleto, Linea, Timeline, Vacio } from '../../components/ui'
import { Confeti } from '../../components/ilustraciones'

const MENSAJE = {
  realizado: 'El negocio está revisando tu pedido y lo confirmará en breve.',
  aceptado: 'El negocio confirmó tu pedido.',
  preparando: 'Tu pedido se está preparando.',
  listo: 'Está listo. Ya le avisamos a un domiciliario.',
  asignado: 'El domiciliario va por tu pedido.',
  recogido: 'El domiciliario ya recogió tu pedido.',
  en_camino: 'El domiciliario va hacia tu dirección.',
  entregado: 'Pedido entregado. Gracias por usar TRÁE.',
  cancelado: 'Este pedido fue cancelado.',
}

// Confeti una sola vez: al crear el pedido y cuando llega (por pedido, en este celular).
function useCelebracion(pedido, esNuevo) {
  const [momento, setMomento] = useState(null)
  const clave = pedido && (pedido.estado === 'entregado' ? 'entregado' : esNuevo && pedido.estado === 'realizado' ? 'nuevo' : null)
  useEffect(() => {
    if (!clave) return
    const k = `trae_fiesta_${pedido.id}_${clave}`
    try {
      if (localStorage.getItem(k)) return
      localStorage.setItem(k, '1')
    } catch {}
    setMomento(clave)
  }, [clave]) // eslint-disable-line react-hooks/exhaustive-deps
  return momento
}

const iniciales = (nombre = '') => nombre.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase()

export default function Pedido() {
  const { id } = useParams()
  const [params] = useSearchParams()
  const db = useDB()
  const { pedidos, cargando, error, recargar } = usePedidosCliente([id])
  const [verDetalle, setVerDetalle] = useState(false)
  const pedido = pedidos[0]
  const celebrar = useCelebracion(pedido, params.get('nuevo'))

  if (cargando) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Esqueleto className="h-52 rounded-3xl" />
        <Esqueleto className="h-40 rounded-3xl" />
      </div>
    )
  }
  if (!pedido) {
    return <Vacio icono={Receipt} titulo="No encontramos este pedido" accion={<Link to="/" className="btn-verde">Ir al inicio</Link>}>{error}</Vacio>
  }

  const { comercio, domiciliario: dom } = pedido
  const cuentaPago = /nequi/i.test(pedido.pago) ? comercio.nequi : /daviplata/i.test(pedido.pago) ? comercio.daviplata : null
  const cancelado = pedido.estado === 'cancelado'
  const entregado = pedido.estado === 'entregado'
  // Avance de 0 a 100 según el paso del flujo, y minutos que faltan según el tiempo del negocio.
  const avance = Math.round((Math.max(FLUJO.indexOf(pedido.estado), 0) / (FLUJO.length - 1)) * 100)
  const tiempoMax = db.comercios.find((c) => c.id === pedido.comercioId)?.tiempoMax || 40
  const faltan = Math.round((new Date(pedido.creado).getTime() + tiempoMax * 60000 - Date.now()) / 60000)
  const eta = faltan > 1 ? `${faltan} min` : 'Ya casi'
  const resumen =
    `Hola, hice el pedido *${pedido.codigo}* en TRÁE a ${comercio.nombre}:\n` +
    pedido.items.map((i) => `• ${i.cantidad} × ${i.nombre}`).join('\n') +
    `\nTotal: ${pesos(pedido.total)} (${pedido.pago})\nDirección: ${pedido.direccion}`

  // Mensaje para el negocio: todo lo que necesita para preparar y confirmar.
  const mensajeNegocio = [
    `🛵 *Nuevo pedido TRÁE ${pedido.codigo}*`,
    '',
    ...pedido.items.map((i) => `• ${i.cantidad} × ${i.nombre}`),
    pedido.notas ? `📝 ${pedido.notas}` : null,
    '',
    `Productos: ${pesos(pedido.subtotal)}`,
    pedido.descuento > 0 && `Cupón ${pedido.cuponCodigo}: −${pesos(pedido.descuento)}`,
    `Total a cobrar: *${pesos(pedido.total)}* (${pedido.pago})`,
    '',
    `👤 ${pedido.cliente.nombre} · ${pedido.cliente.telefono}`,
    `📍 ${pedido.direccion}${pedido.referencia ? ` (${pedido.referencia})` : ''}`,
    '',
    `Confírmalo en tu panel: ${location.origin}/#/comercio`,
  ].filter((l) => l !== false && l !== null && l !== undefined).join('\n')

  const cancelar = async () => {
    const ok = await confirmar('¿Cancelar este pedido?', {
      detalle: 'Solo puedes cancelarlo mientras el negocio no lo haya confirmado.',
      aceptar: 'Sí, cancelar', cancelar: 'No', peligro: true,
    })
    if (ok) intentar(async () => { await cancelarPedidoCliente(pedido.id); recargar() }, 'Pedido cancelado')
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {/* Estado actual: tarjeta de seguimiento */}
      <section
        className={`relative overflow-hidden rounded-4xl p-5 shadow-elevada sm:p-6 ${
          cancelado ? 'bg-red-50 text-red-900' : entregado ? 'bg-trae-verde-oscuro text-white' : 'bg-trae-azul text-white'
        }`}
      >
        {params.get('nuevo') && pedido.estado === 'realizado' && (
          <p className="mb-3 inline-block rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold">Pedido enviado</p>
        )}
        <p className={`text-xs font-extrabold ${cancelado ? 'text-red-700/70' : 'text-white/60'}`}>Pedido {pedido.codigo}</p>
        <h1 className="mt-1 text-[1.9rem] font-black leading-[1.05] sm:text-4xl">{ESTADOS[pedido.estado].label}</h1>
        <p className={`mt-1.5 text-sm font-semibold ${cancelado ? '' : 'text-white/80'}`}>{MENSAJE[pedido.estado]}</p>

        {!cancelado && !entregado && (
          <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-4">
            <div className="flex items-center gap-3">
              <p className="font-display text-4xl font-extrabold leading-none text-trae-amarillo">{eta}</p>
              <p className="text-sm font-semibold leading-tight text-white/75">Tiempo<br />estimado</p>
            </div>
            <div className="flex w-full min-w-0 items-center gap-3 rounded-2xl bg-white/5 p-2.5 sm:w-auto sm:flex-1 sm:justify-end sm:bg-transparent sm:p-0">
              {dom ? (
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-trae-amarillo font-display text-lg font-extrabold text-trae-azul">{iniciales(dom.nombre)}</span>
              ) : (
                <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/10 text-2xl">{comercio.emoji}</span>
              )}
              <div className="min-w-0 flex-1 sm:flex-none sm:text-right">
                <p className="truncate font-extrabold">{dom ? dom.nombre : comercio.nombre}</p>
                <p className="text-xs font-semibold text-white/65">{dom ? 'Tu domiciliario' : 'Preparando tu pedido'}</p>
              </div>
              {dom ? (
                <>
                  <a href={`tel:${dom.telefono}`} className="grid size-11 shrink-0 place-items-center rounded-2xl bg-white/10 transition hover:bg-white/20" aria-label={`Llamar a ${dom.nombre}`}><Phone className="size-5" /></a>
                  <a href={whatsapp(dom.telefono, `Hola ${dom.nombre}, soy ${pedido.cliente.nombre}, del pedido ${pedido.codigo} de TRÁE.`)} target="_blank" rel="noreferrer" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-trae-verde transition hover:brightness-110" aria-label={`Escribir a ${dom.nombre}`}><MessageCircle className="size-5" /></a>
                </>
              ) : comercio.telefono && (
                <a href={whatsapp(comercio.telefono, `Hola, pregunto por mi pedido ${pedido.codigo} de TRÁE.`)} target="_blank" rel="noreferrer" className="grid size-11 shrink-0 place-items-center rounded-2xl bg-trae-verde transition hover:brightness-110" aria-label={`Escribir a ${comercio.nombre}`}><MessageCircle className="size-5" /></a>
              )}
            </div>
          </div>
        )}

        {!cancelado && (
          <div className="mt-6" role="progressbar" aria-label="Avance del pedido" aria-valuemin={0} aria-valuemax={100} aria-valuenow={avance}>
            <div className={`relative mt-3 h-3 rounded-full ${entregado ? 'bg-white/30' : 'bg-white/10'}`}>
              <div className={`h-full rounded-full transition-[width] duration-700 ease-out ${entregado ? 'bg-white' : 'bg-trae-verde'}`} style={{ width: `${Math.max(avance, 4)}%` }} />
              {/* Marcador del avance: círculo con el icono de reparto */}
              <span
                className={`absolute top-1/2 grid size-9 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full shadow-elevada ring-4 transition-[left] duration-700 ease-out ${
                  entregado ? 'bg-white text-trae-verde-oscuro ring-trae-verde' : 'bg-white text-trae-azul ring-trae-azul'
                }`}
                style={{ left: `clamp(1.125rem, ${avance}%, calc(100% - 1.125rem))` }}
              >
                {entregado ? <Check className="size-5" strokeWidth={3} /> : <Bike className="size-5" />}
              </span>
              <span className="absolute right-1 top-1/2 size-1.5 -translate-y-1/2 rounded-full bg-white/50" />
            </div>
            <div className="mt-4 flex justify-between text-mini font-bold text-white/60">
              <span>Confirmado</span><span>Preparando</span><span>En camino</span><span>Entregado</span>
            </div>
          </div>
        )}
        {celebrar && <Confeti />}
      </section>

      {/* Paso final: avisar al negocio. Es la garantía de que se entere aunque no tenga el panel abierto. */}
      {pedido.estado === 'realizado' && comercio.telefono && (
        <section className={`card overflow-hidden ${params.get('nuevo') ? 'ring-4 ring-trae-verde/40' : ''}`}>
          <div className="flex items-start gap-3 p-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#25d366] text-white">
              <MessageCircle className="size-6" />
            </span>
            <div className="flex-1">
              <p className="text-xs font-extrabold text-trae-verde-oscuro">Último paso</p>
              <p className="font-black leading-snug">Avísale a {comercio.nombre} por WhatsApp</p>
              <p className="text-sm text-suave">Así lo confirman más rápido. El mensaje ya va escrito con tu pedido.</p>
            </div>
          </div>
          <a
            href={whatsapp(comercio.telefono, mensajeNegocio)}
            target="_blank"
            rel="noreferrer"
            className="flex items-center justify-center gap-2 bg-[#25d366] py-3.5 font-black text-white transition hover:brightness-95"
          >
            <MessageCircle className="size-5" /> Enviar pedido por WhatsApp
          </a>
        </section>
      )}

      {/* Pago por transferencia */}
      {cuentaPago && !['cancelado', 'entregado'].includes(pedido.estado) && (
        <section className="card p-4">
          <p className="mb-2 flex items-center gap-2 font-black"><Smartphone className="size-5 text-trae-verde" /> Paga por {pedido.pago}</p>
          <div className="flex items-center gap-3 rounded-2xl bg-trae-verde-claro p-3">
            <div className="min-w-0 flex-1">
              <p className="font-display text-2xl font-extrabold tracking-wide">{celularBonito(cuentaPago)}</p>
              <p className="text-xs font-bold text-suave">A nombre de {comercio.nombre} · Total {pesos(pedido.total)}</p>
            </div>
            <BotonCopiar texto={cuentaPago} />
          </div>
          <p className="mt-2 text-xs text-suave">
            {pedido.estado === 'realizado' ? 'Transfiere cuando el negocio confirme tu pedido.' : 'Ya puedes transferir.'} Luego envía el comprobante:
          </p>
          <a
            href={whatsapp(comercio.telefono, `Hola, te envío el comprobante de pago del pedido ${pedido.codigo} (${pesos(pedido.total)}).`)}
            target="_blank"
            rel="noreferrer"
            className="btn-borde mt-2 w-full"
          >
            <MessageCircle className="size-4" /> Enviar comprobante por WhatsApp
          </a>
        </section>
      )}

      {/* Detalle del progreso */}
      {!cancelado && (
        <section className="card p-4">
          <button onClick={() => setVerDetalle(!verDetalle)} className="flex w-full items-center justify-between font-black" aria-expanded={verDetalle}>
            Detalle del seguimiento
            <ChevronDown className={`size-5 transition ${verDetalle ? 'rotate-180' : ''}`} />
          </button>
          {verDetalle && <div className="mt-4 animate-entrar"><Timeline pedido={pedido} /></div>}
        </section>
      )}

      {/* Resumen */}
      <section className="card p-4">
        <p className="mb-3 flex items-center gap-2 font-black"><span className="text-xl">{comercio.emoji}</span> {comercio.nombre}</p>
        <ul className="mb-3 space-y-2 text-sm">
          {pedido.items.map((i) => (
            <li key={i.productoId} className="flex justify-between gap-2">
              <span className="flex items-center gap-2"><span className="grid size-8 shrink-0 place-items-center rounded-xl bg-fondo text-lg">{emojiProducto(i.nombre, comercio.emoji)}</span><span><b>{i.cantidad}×</b> {i.nombre}</span></span>
              <span className="font-semibold">{pesos(i.precio * i.cantidad)}</span>
            </li>
          ))}
        </ul>
        <div className="space-y-1 border-t border-dashed border-linea pt-3">
          <Linea etiqueta="Productos" valor={pesos(pedido.subtotal)} />
          <Linea etiqueta="Domicilio" valor={pesos(pedido.domicilio)} />
          {pedido.descuento > 0 && <Linea etiqueta={`Cupón ${pedido.cuponCodigo}`} valor={`−${pesos(pedido.descuento)}`} />}
          <Linea etiqueta="Total" valor={pesos(pedido.total)} fuerte />
          <p className="text-right text-xs font-semibold text-suave">{pedido.pago}</p>
        </div>
        <p className="mt-3 flex items-start gap-2 rounded-2xl bg-fondo p-3 text-sm">
          <MapPin className="mt-0.5 size-4 shrink-0 text-suave" />
          <span>{pedido.direccion}{pedido.referencia && <span className="text-suave"> · {pedido.referencia}</span>}
            {pedido.ubicacion && <span className="block text-xs font-semibold text-trae-verde-oscuro">Compartiste tu ubicación con el domiciliario</span>}
          </span>
        </p>
      </section>

      <div className="flex flex-wrap gap-2">
        {db.config.whatsappTrae && (
          <a className="btn-verde flex-1" href={whatsapp(db.config.whatsappTrae, resumen)} target="_blank" rel="noreferrer">
            <MessageCircle className="size-5" /> Escribir a TRÁE
          </a>
        )}
        {pedido.estado === 'realizado' && <button className="btn-rojo" onClick={cancelar}>Cancelar pedido</button>}
        <Link to="/" className="btn-borde">Seguir comprando</Link>
      </div>
    </div>
  )
}
