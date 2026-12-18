import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Banknote, Check, ChevronRight, Clock, LocateFixed, NotebookPen, Smartphone, TicketPercent, Trash2, X } from 'lucide-react'
import { crearPedido, useDB, validarCupon } from '../../lib/db'
import { useCart } from '../../lib/cart'
import { METODOS_PAGO, beneficioCupon, celularBonito, normalizarCelular, pagosDe, pesos, tiempoTexto, vigente } from '../../lib/constants'
import { confirmar } from '../../lib/avisos'
import { Avatar, Cantidad, Linea, Vacio } from '../../components/ui'
import { BotonCopiar, FotoProducto } from '../../components/promo'
import { BolsaVacia } from '../../components/ilustraciones'
import { useMisCupones, usarCupon } from '../../lib/cupones'
import { guardarMiPedido } from './MisPedidos'

const DATOS_KEY = 'trae_datos_cliente'
const datosGuardados = () => {
  try {
    return JSON.parse(localStorage.getItem(DATOS_KEY)) || {}
  } catch {
    return {}
  }
}
const ICONO_PAGO = { efectivo: Banknote, nequi: Smartphone, daviplata: Smartphone }

export default function Carrito() {
  const db = useDB()
  const { cart, cambiar, vaciar } = useCart()
  const navigate = useNavigate()
  const [form, setForm] = useState(() => ({
    nombre: '', telefono: '', direccion: '', referencia: '', pago: 'efectivo', acepta: false, ...datosGuardados(), notas: '',
  }))
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [cupon, setCupon] = useState(null)
  const [pin, setPin] = useState(() => datosGuardados().ubicacion || null) // { lat, lng, precision } del GPS
  const [buscandoPin, setBuscandoPin] = useState(false)

  const comercio = db.comercios.find((c) => c.id === cart.comercioId)
  const lineas = Object.entries(cart.items)
    .map(([pid, n]) => ({ prod: db.productos.find((p) => p.id === pid), n }))
    .filter((l) => l.prod)

  if (!comercio || !lineas.length) {
    return (
      <Vacio ilustracion={<BolsaVacia />} titulo="Tu bolsa está vacía" accion={<Link to="/" className="btn-verde">Ver negocios</Link>}>
        Agrega productos de cualquier negocio de {db.config.ciudad} y te los llevamos hasta la puerta.
      </Vacio>
    )
  }

  const subtotal = lineas.reduce((s, l) => s + l.prod.precio * l.n, 0)
  const domicilio = db.config.tarifaDomicilio
  const descuento = cupon?.descuento || 0
  const total = subtotal + domicilio - descuento
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  // Solo los medios que acepta este negocio (efectivo siempre).
  const pagos = pagosDe(comercio)
  const pago = pagos.some((m) => m.id === form.pago) ? form.pago : 'efectivo'
  const cuentaPago = pago === 'nequi' ? comercio.nequi : pago === 'daviplata' ? comercio.daviplata : null
  const faltaMinimo = comercio.pedidoMinimo > subtotal ? comercio.pedidoMinimo - subtotal : 0

  const marcarPin = () => {
    if (!navigator.geolocation) return setError('Tu navegador no permite compartir la ubicación.')
    setError('')
    setBuscandoPin(true)
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setPin({ lat: coords.latitude, lng: coords.longitude, precision: Math.round(coords.accuracy) })
        setBuscandoPin(false)
      },
      (err) => {
        setBuscandoPin(false)
        setError(err.code === 1
          ? 'No diste permiso para ver tu ubicación. Puedes activarlo en el navegador o escribir bien la dirección.'
          : 'No pudimos encontrar tu ubicación. Intenta de nuevo al aire libre o escribe bien la dirección.')
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    )
  }

  const enviar = async (e) => {
    e.preventDefault()
    setError('')
    if (!comercio.abierto) return setError('Este negocio está cerrado en este momento.')
    if (faltaMinimo) return setError(`Te faltan ${pesos(faltaMinimo)} para el pedido mínimo de ${comercio.nombre}.`)
    if (!normalizarCelular(form.telefono)) return setError('Revisa tu celular: 10 dígitos y empieza por 3.')
    if (!form.acepta) return setError('Debes aceptar la política de tratamiento de datos.')
    setEnviando(true)
    try {
      const pedidoId = await crearPedido({
        comercioId: comercio.id,
        items: Object.fromEntries(lineas.map(({ prod, n }) => [prod.id, n])),
        cliente: { nombre: form.nombre.trim(), telefono: form.telefono.trim() },
        direccion: form.direccion.trim(),
        referencia: form.referencia.trim(),
        ubicacion: pin ? { lat: pin.lat, lng: pin.lng } : null,
        pago: METODOS_PAGO.find((m) => m.id === pago)?.label,
        notas: form.notas.trim(),
        cupon: cupon?.codigo,
        acepta: form.acepta,
      })
      if (cupon) usarCupon(null)
      const { notas, ...recordar } = form
      try {
        localStorage.setItem(DATOS_KEY, JSON.stringify({ ...recordar, ubicacion: pin }))
      } catch {}
      guardarMiPedido(pedidoId)
      vaciar()
      navigate(`/pedido/${pedidoId}?nuevo=1`)
    } catch (err) {
      setError(err.message)
      setEnviando(false)
    }
  }

  const vaciarCarrito = async () => {
    if (await confirmar('¿Vaciar el carrito?', { aceptar: 'Vaciar', peligro: true })) vaciar()
  }

  return (
    <form onSubmit={enviar} className="mx-auto max-w-4xl">
      <h1 className="mb-4 text-2xl font-black">Finalizar pedido</h1>
      <div className="grid items-start gap-4 md:grid-cols-[1fr_22rem]">
        <div className="min-w-0 space-y-4">
          {/* Productos */}
          <Seccion
            paso={1}
            listo
            titulo="Tu pedido"
            extra={
              <button type="button" onClick={vaciarCarrito} className="flex items-center gap-1 text-sm font-bold text-red-600">
                <Trash2 className="size-4" /> Vaciar
              </button>
            }
          >
            <Link to={`/c/${comercio.id}`} className="mb-3 flex items-center gap-3 rounded-2xl bg-fondo p-2 pr-3">
              <Avatar comercio={comercio} tam="sm" />
              <span className="flex-1 font-extrabold">{comercio.nombre}</span>
              <span className="text-sm font-bold text-trae-verde">+ Agregar más</span>
            </Link>
            <ul className="divide-y divide-linea">
              {lineas.map(({ prod, n }) => (
                <li key={prod.id} className="flex items-center gap-3 py-3">
                  <FotoProducto producto={prod} comercio={comercio} className="size-14 text-3xl" />
                  <div className="min-w-0 flex-1">
                    <p className="font-bold leading-snug">{prod.nombre}</p>
                    <p className="text-sm font-semibold text-suave">{pesos(prod.precio * n)}</p>
                  </div>
                  <Cantidad tam="sm" valor={n} onMenos={() => cambiar(comercio.id, prod.id, -1)} onMas={() => cambiar(comercio.id, prod.id, 1)} />
                </li>
              ))}
            </ul>
          </Seccion>

          {/* Entrega */}
          <Seccion paso={2} listo={Boolean(form.direccion.trim())} titulo="¿A dónde lo llevamos?">
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo id="dir" label="Dirección" className="sm:col-span-2">
                <input id="dir" className="input" required value={form.direccion} onChange={set('direccion')} placeholder="Calle 22 # 12-40, barrio Centro" autoComplete="street-address" />
              </Campo>
              <Campo id="ref" label="Punto de referencia" opcional className="sm:col-span-2">
                <input id="ref" className="input" value={form.referencia} onChange={set('referencia')} placeholder="Casa de rejas verdes, frente al parque…" />
              </Campo>
              <div className="sm:col-span-2">
                {pin ? (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-trae-verde-claro px-3 py-2.5 text-sm text-trae-verde-oscuro">
                    <span className="flex items-center gap-2 font-semibold">
                      <Check className="size-4 shrink-0" /> Ubicación lista
                      {pin.precision > 0 && <span className="font-normal">(±{pin.precision} m)</span>}
                    </span>
                    <span className="flex gap-1">
                      <button type="button" className="btn-suave btn-sm" onClick={marcarPin} disabled={buscandoPin}>Actualizar</button>
                      <button type="button" className="btn-suave btn-sm" onClick={() => setPin(null)} aria-label="Quitar ubicación"><X className="size-4" /></button>
                    </span>
                  </div>
                ) : (
                  <button type="button" className="btn-suave w-full" onClick={marcarPin} disabled={buscandoPin}>
                    <LocateFixed className="size-4" /> {buscandoPin ? 'Buscando tu ubicación…' : 'Usar mi ubicación actual'}
                  </button>
                )}
                <p className="mt-1.5 text-xs text-suave">Opcional: así el domiciliario llega directo a tu puerta.</p>
              </div>
            </div>
          </Seccion>

          <Seccion paso={3} listo={Boolean(form.nombre.trim() && normalizarCelular(form.telefono) && form.acepta)} titulo="Tus datos">
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo id="nombre" label="Nombre">
                <input id="nombre" className="input" required value={form.nombre} onChange={set('nombre')} autoComplete="name" placeholder="¿Cómo te llamas?" />
              </Campo>
              <Campo id="tel" label="Celular (WhatsApp)">
                <input id="tel" className="input" required inputMode="tel" value={form.telefono} onChange={set('telefono')} autoComplete="tel" placeholder="300 123 4567" />
              </Campo>
            </div>
            <p className="mt-2 text-xs text-suave">Guardamos estos datos en tu celular para tu próximo pedido.</p>
            <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-2xl bg-fondo p-3 text-sm">
              <input
                type="checkbox"
                className="mt-0.5 size-5 shrink-0 accent-trae-verde"
                checked={form.acepta}
                onChange={(e) => setForm((f) => ({ ...f, acepta: e.target.checked }))}
              />
              <span>
                Acepto la <Link to="/privacidad" target="_blank" className="font-bold underline">política de tratamiento de datos</Link> y
                los términos de TRÁE. Mis datos se usan solo para entregar este pedido.
              </span>
            </label>
          </Seccion>

          <Seccion paso={4} listo titulo="¿Cómo vas a pagar?">
            <div className={`grid gap-2 ${pagos.length === 3 ? 'sm:grid-cols-3' : pagos.length === 2 ? 'sm:grid-cols-2' : ''}`}>
              {pagos.map((m) => {
                const Icono = ICONO_PAGO[m.id]
                const activo = pago === m.id
                return (
                  <label
                    key={m.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3 text-sm font-bold transition ${
                      activo ? 'border-trae-verde bg-trae-verde-claro' : 'border-linea hover:border-trae-verde/40'
                    }`}
                  >
                    <input type="radio" name="pago" value={m.id} checked={activo} onChange={set('pago')} className="sr-only" />
                    <Icono className={`size-5 ${activo ? 'text-trae-verde' : 'text-suave'}`} />
                    {m.label}
                  </label>
                )
              })}
            </div>
            {cuentaPago && (
              <div className="mt-3 flex items-center gap-3 rounded-2xl border-2 border-dashed border-trae-verde/50 bg-trae-verde-claro p-3">
                <Smartphone className="size-6 shrink-0 text-trae-verde" />
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-bold">Transfiere a <span className="capitalize">{pago}</span> cuando el negocio confirme:</p>
                  <p className="font-display text-xl font-extrabold tracking-wide">{celularBonito(cuentaPago)}</p>
                  <p className="text-xs text-suave">A nombre de {comercio.nombre}. Envíale el comprobante por WhatsApp.</p>
                </div>
                <BotonCopiar texto={cuentaPago} />
              </div>
            )}
            {pagos.length === 1 && <p className="mt-2 text-xs text-suave">Este negocio por ahora solo recibe efectivo.</p>}
          </Seccion>

          <SeccionCupon db={db} comercio={comercio} subtotal={subtotal} telefono={form.telefono} cupon={cupon} onCambio={setCupon} />

          <Seccion icono={NotebookPen} titulo="Notas para el negocio" opcional>
            <textarea className="input" rows={2} value={form.notas} onChange={set('notas')} placeholder="Sin cebolla, traer cambio de $50.000…" aria-label="Notas" />
          </Seccion>
        </div>

        {/* Resumen */}
        <aside className="card sticky top-20 space-y-2 p-5 max-md:hidden">
          <Resumen subtotal={subtotal} domicilio={domicilio} descuento={descuento} cupon={cupon} total={total} comercio={comercio} faltaMinimo={faltaMinimo} />
          {error && <ErrorMsg>{error}</ErrorMsg>}
          <button className="btn-verde mt-2 w-full py-3.5 text-lg" disabled={enviando || faltaMinimo > 0}>
            {enviando ? 'Enviando…' : 'Hacer pedido'}
          </button>
          <p className="text-center text-xs text-suave">{cuentaPago ? 'Transfieres cuando el negocio confirme.' : 'Pagas cuando recibes tu pedido.'}</p>
        </aside>
      </div>

      {/* Barra fija en celular */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-linea bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-elevada backdrop-blur md:hidden">
        {error && <ErrorMsg>{error}</ErrorMsg>}
        <button className="btn-verde flex w-full justify-between rounded-3xl py-3.5 pl-5 pr-4 text-lg" disabled={enviando || faltaMinimo > 0}>
          <span>{enviando ? 'Enviando…' : 'Hacer pedido'}</span>
          <span className="flex items-center gap-1">{pesos(total)} <ChevronRight className="size-5" /></span>
        </button>
      </div>
      <div className="card mt-4 p-5 md:hidden">
        <Resumen subtotal={subtotal} domicilio={domicilio} descuento={descuento} cupon={cupon} total={total} comercio={comercio} faltaMinimo={faltaMinimo} />
      </div>
      <div className="h-24 md:hidden" aria-hidden />
    </form>
  )
}

function Resumen({ subtotal, domicilio, descuento, cupon, total, comercio, faltaMinimo }) {
  return (
    <div className="space-y-1.5">
      <p className="mb-2 font-black">Resumen</p>
      <Linea etiqueta="Productos" valor={pesos(subtotal)} />
      <Linea etiqueta="Domicilio" valor={pesos(domicilio)} />
      {descuento > 0 && (
        <div className="flex justify-between text-sm font-bold text-trae-verde-oscuro">
          <span>Cupón {cupon.codigo}</span>
          <span>−{pesos(descuento)}</span>
        </div>
      )}
      <div className="my-2 border-t border-dashed border-linea" />
      <Linea etiqueta="Total" valor={pesos(total)} fuerte />
      {comercio.tiempoMin > 0 && (
        <p className="flex items-center gap-1.5 pt-1 text-xs font-bold text-suave"><Clock className="size-3.5" /> Llega en {tiempoTexto(comercio)} aprox.</p>
      )}
      {faltaMinimo > 0 && (
        <div className="mt-2 rounded-2xl bg-trae-amarillo-claro p-3 text-xs font-bold">
          Te faltan {pesos(faltaMinimo)} para el pedido mínimo ({pesos(comercio.pedidoMinimo)}).
          <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-black/10">
            <span className="block h-full rounded-full bg-trae-verde" style={{ width: `${(subtotal / comercio.pedidoMinimo) * 100}%` }} />
          </span>
        </div>
      )}
    </div>
  )
}

// Bloque del checkout. Con "paso" muestra el número, que cambia a check cuando está completo.
function Seccion({ icono: Icono, paso, listo, titulo, opcional, extra, children }) {
  return (
    <section className="card p-4 sm:p-5">
      <div className="mb-3 flex items-center gap-2.5">
        {paso ? (
          <span
            className={`grid size-7 shrink-0 place-items-center rounded-full text-sm font-black transition-colors ${
              listo ? 'bg-trae-verde text-white' : 'bg-trae-azul-claro text-trae-azul'
            }`}
            aria-label={listo ? `Paso ${paso} completo` : `Paso ${paso}`}
          >
            {listo ? <Check className="size-4" strokeWidth={3} /> : paso}
          </span>
        ) : (
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-fondo text-suave"><Icono className="size-4" /></span>
        )}
        <h2 className="flex-1 text-lg font-extrabold leading-tight">
          {titulo} {opcional && <span className="text-sm font-semibold text-suave">(opcional)</span>}
        </h2>
        {extra}
      </div>
      {children}
    </section>
  )
}

function Campo({ id, label, opcional, className = '', children }) {
  return (
    <div className={className}>
      <label className="label" htmlFor={id}>
        {label} {opcional && <span className="font-semibold text-suave">(opcional)</span>}
      </label>
      {children}
    </div>
  )
}

function ErrorMsg({ children }) {
  return <p className="mb-2 rounded-2xl bg-red-50 px-3 py-2 text-sm font-bold text-red-700">{children}</p>
}

// Cupón: escribir el código o tocar uno disponible. Se valida en la base de datos
// y se vuelve a validar si cambia el carrito.
function SeccionCupon({ db, comercio, subtotal, telefono, cupon, onCambio }) {
  const { activo } = useMisCupones()
  const [codigo, setCodigo] = useState(activo || '')
  const [error, setError] = useState('')
  const [validando, setValidando] = useState(false)

  const disponibles = db.cupones.filter((k) => k.publico && vigente(k) && (!k.comercioId || k.comercioId === comercio.id))

  const aplicar = async (cod, silencioso = false) => {
    const c = String(cod || '').trim().toUpperCase()
    if (!c) return
    setValidando(true)
    setError('')
    try {
      const r = await validarCupon(c, comercio.id, subtotal, telefono)
      onCambio(r)
      setCodigo(r.codigo)
      usarCupon(r.codigo)
    } catch (e) {
      onCambio(null)
      if (!silencioso || cupon) setError(e.message)
    }
    setValidando(false)
  }

  // Aplica el cupón elegido antes (desde Promos o el negocio) y revalida si cambia el subtotal.
  useEffect(() => {
    const c = cupon?.codigo || activo
    if (c) aplicar(c, !cupon)
  }, [subtotal, comercio.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const quitar = () => {
    onCambio(null)
    setCodigo('')
    setError('')
    usarCupon(null)
  }

  return (
    <Seccion icono={TicketPercent} titulo="Cupón" opcional={!cupon}>
      {cupon ? (
        <div className="flex items-center gap-3 rounded-2xl border-2 border-dashed border-trae-verde bg-trae-verde-claro p-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-trae-verde text-white"><Check className="size-5" strokeWidth={3} /></span>
          <div className="min-w-0 flex-1">
            <p className="font-mono text-sm font-black tracking-wider">{cupon.codigo}</p>
            <p className="truncate text-sm font-bold text-trae-verde-oscuro">
              Ahorras {pesos(cupon.descuento)}{cupon.descripcion ? ` · ${cupon.descripcion}` : ''}
            </p>
          </div>
          <button type="button" onClick={quitar} className="btn-icono text-suave hover:bg-white" aria-label="Quitar cupón"><X className="size-5" /></button>
        </div>
      ) : (
        <>
          <div className="flex gap-2">
            <input
              className="input font-mono uppercase tracking-wider placeholder:font-sans placeholder:normal-case placeholder:tracking-normal"
              placeholder="Escribe tu código"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase())}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  aplicar(codigo)
                }
              }}
              aria-label="Código de cupón"
            />
            <button type="button" className="btn-azul shrink-0" disabled={!codigo.trim() || validando} onClick={() => aplicar(codigo)}>
              {validando ? '…' : 'Aplicar'}
            </button>
          </div>
          {error && <p className="mt-2 text-sm font-bold text-red-700">{error}</p>}
          {disponibles.length > 0 && (
            <div className="mt-3">
              <p className="mb-1.5 text-xs font-extrabold text-suave">Disponibles para ti</p>
              <div className="flex flex-wrap gap-2">
                {disponibles.map((k) => (
                  <button
                    key={k.id}
                    type="button"
                    onClick={() => aplicar(k.codigo)}
                    className="btn btn-sm border-2 border-dashed border-trae-amarillo-oscuro bg-trae-amarillo-claro text-left hover:bg-trae-amarillo/40"
                  >
                    <TicketPercent className="size-4 text-trae-azul" />
                    <span><span className="font-mono font-black">{k.codigo}</span> · {beneficioCupon(k)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </Seccion>
  )
}
