import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ChevronDown, MapPin, MessageCircle, Phone, Receipt, Smartphone } from 'lucide-react'
import { cancelarPedidoCliente, intentar, useDB, usePedidosCliente } from '../../lib/db'
import { ESTADOS, celularBonito, emojiProducto, pesos, whatsapp } from '../../lib/constants'
import { BotonCopiar } from '../../components/promo'
import { confirmar } from '../../lib/avisos'
import { Esqueleto, ICONO_ESTADO, Linea, Timeline, Vacio } from '../../components/ui'
import { Confeti, RutaPedido } from '../../components/ilustraciones'

const MENSAJE = {
  realizado: 'El negocio ya lo está mirando. ¡Ahorita lo confirman!',
  aceptado: '¡Confirmado! Ya le van a meter la mano.',
  preparando: 'Lo están preparando con cariño.',
  listo: 'Está listo. Ya le avisamos a un domiciliario.',
  asignado: 'El domiciliario va por tu pedido.',
  recogido: 'El domiciliario ya recogió tu pedido.',
  en_camino: 'Va rumbo a tu casa. ¡Pendiente de la puerta!',
  entregado: '¡Que lo disfrutes! Gracias por pedir con TRÁE 💛',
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
  const Icono = ICONO_ESTADO[pedido.estado]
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
      {/* Estado actual */}
      <section
        className={`relative overflow-hidden rounded-3xl p-5 shadow-suave ${
          cancelado ? 'bg-red-50' : entregado ? 'bg-trae-verde text-white' : 'bg-trae-amarillo'
        }`}
      >
        {params.get('nuevo') && pedido.estado === 'realizado' && (
          <p className="mb-3 inline-block rounded-full bg-white/70 px-3 py-1 text-xs font-extrabold">🎉 ¡Pedido enviado!</p>
        )}
        <div className="flex items-start gap-4">
          <span className={`grid size-14 shrink-0 place-items-center rounded-2xl ${cancelado ? 'bg-red-100 text-red-700' : 'bg-white/80 text-trae-azul'} ${!entregado && !cancelado ? 'animate-brillo' : ''}`}>
            <Icono className="size-8" />
          </span>
          <div className="flex-1">
            <p className={`text-xs font-extrabold uppercase tracking-wide ${entregado ? 'text-white/80' : 'text-trae-azul/60'}`}>
              Pedido {pedido.codigo}
            </p>
            <h1 className="text-2xl font-black leading-tight">{ESTADOS[pedido.estado].label}</h1>
            <p className={`mt-0.5 text-sm font-semibold ${entregado ? 'text-white/90' : 'text-trae-azul/80'}`}>{MENSAJE[pedido.estado]}</p>
          </div>
        </div>
        {!cancelado && <div className="mt-2"><RutaPedido estado={pedido.estado} /></div>}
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
              <p className="text-xs font-extrabold uppercase tracking-wide text-trae-verde-oscuro">Último paso</p>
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

      {/* Domiciliario */}
      {dom && ['asignado', 'recogido', 'en_camino'].includes(pedido.estado) && (
        <section className="card flex items-center gap-3 p-4">
          <span className="grid size-12 place-items-center rounded-full bg-trae-verde-claro text-2xl">🛵</span>
          <div className="flex-1">
            <p className="text-xs font-bold text-suave">Tu domiciliario</p>
            <p className="font-extrabold">{dom.nombre}</p>
          </div>
          <a href={`tel:${dom.telefono}`} className="btn-icono bg-trae-verde text-white" aria-label={`Llamar a ${dom.nombre}`}>
            <Phone className="size-5" />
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
