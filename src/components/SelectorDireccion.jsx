// "Entregar en ▾": muestra la dirección guardada y abre una hoja para cambiarla.
import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown, LocateFixed, MapPin, X } from 'lucide-react'
import { guardarDatosCliente, pedirUbicacion, useDatosCliente } from '../lib/datosCliente'

export default function SelectorDireccion({ ciudad, variante = 'barra' }) {
  const datos = useDatosCliente()
  const [abierto, setAbierto] = useState(false)
  const texto = datos.direccion || 'Elige tu dirección'

  const disparador = variante === 'barra' ? (
    <button onClick={() => setAbierto(true)} className="flex max-w-[15rem] items-center gap-2 rounded-full bg-fondo py-1.5 pl-2.5 pr-3 text-left text-sm transition hover:bg-linea/60">
      <MapPin className="size-4 shrink-0 text-trae-verde-oscuro" strokeWidth={2.5} />
      <span className="min-w-0 leading-tight">
        <span className="block text-[11px] font-semibold text-suave">Entregar en</span>
        <span className="block truncate font-extrabold">{texto}</span>
      </span>
      <ChevronDown className="size-4 shrink-0 text-suave" />
    </button>
  ) : (
    <button onClick={() => setAbierto(true)} className="flex w-full min-w-0 items-center gap-2 text-left">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/70"><MapPin className="size-4 text-trae-verde-oscuro" strokeWidth={2.5} /></span>
      <span className="min-w-0 leading-tight">
        <span className="block text-xs font-bold text-trae-azul/65">Entregar en · {ciudad}</span>
        <span className="flex items-center gap-1 font-extrabold"><span className="truncate">{texto}</span><ChevronDown className="size-4 shrink-0" /></span>
      </span>
    </button>
  )

  return (
    <>
      {disparador}
      {abierto && <HojaDireccion ciudad={ciudad} onCerrar={() => setAbierto(false)} />}
    </>
  )
}

function HojaDireccion({ ciudad, onCerrar }) {
  const datos = useDatosCliente()
  const [direccion, setDireccion] = useState(datos.direccion || '')
  const [referencia, setReferencia] = useState(datos.referencia || '')
  const [pin, setPin] = useState(datos.ubicacion || null)
  const [buscando, setBuscando] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onCerrar()
    document.addEventListener('keydown', esc)
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', esc)
      document.body.style.overflow = ''
    }
  }, [onCerrar])

  const gps = async () => {
    setError('')
    setBuscando(true)
    try {
      setPin(await pedirUbicacion())
    } catch (e) {
      setError(e.message)
    }
    setBuscando(false)
  }
  const guardar = (e) => {
    e.preventDefault()
    if (!direccion.trim()) return setError('Escribe la dirección para que el domiciliario la encuentre.')
    guardarDatosCliente({ direccion: direccion.trim(), referencia: referencia.trim(), ubicacion: pin })
    onCerrar()
  }

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center">
      <div className="absolute inset-0 bg-trae-azul/40 backdrop-blur-[2px]" onClick={onCerrar} />
      <form
        onSubmit={guardar}
        role="dialog"
        aria-modal="true"
        aria-label="¿A dónde lo llevamos?"
        className="relative w-full max-w-md animate-entrar rounded-t-[1.75rem] bg-white p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-elevada sm:rounded-[1.75rem]"
      >
        <div className="mx-auto mb-4 h-1.5 w-10 rounded-full bg-linea sm:hidden" />
        <div className="mb-4 flex items-start justify-between gap-3">
          <div>
            <h2 className="text-xl font-black">¿A dónde lo llevamos?</h2>
            <p className="text-sm text-suave">Entregamos en {ciudad}.</p>
          </div>
          <button type="button" onClick={onCerrar} className="btn-icono size-9 text-suave hover:bg-fondo" aria-label="Cerrar"><X className="size-5" /></button>
        </div>

        <button type="button" onClick={gps} disabled={buscando} className={`mb-4 flex w-full items-center gap-3 rounded-2xl border-2 p-3 text-left transition ${pin ? 'border-trae-verde bg-trae-verde-claro' : 'border-linea hover:border-trae-verde/50'}`}>
          <span className={`grid size-10 shrink-0 place-items-center rounded-full ${pin ? 'bg-trae-verde text-white' : 'bg-fondo text-trae-verde-oscuro'}`}>
            {pin ? <Check className="size-5" /> : <LocateFixed className="size-5" />}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-extrabold">{buscando ? 'Buscando tu ubicación…' : pin ? 'Ubicación guardada' : 'Usar mi ubicación actual'}</span>
            <span className="block text-xs text-suave">{pin ? `Precisión ±${pin.precision || '?'} m · toca para actualizar` : 'El domiciliario llega directo con el GPS'}</span>
          </span>
        </button>

        <label className="mb-1 block text-sm font-bold" htmlFor="sel-dir">Dirección</label>
        <input id="sel-dir" className="input mb-3" value={direccion} onChange={(e) => setDireccion(e.target.value)} placeholder="Calle 22 # 12-40, barrio Centro" autoComplete="street-address" />
        <label className="mb-1 block text-sm font-bold" htmlFor="sel-ref">Punto de referencia <span className="font-semibold text-suave">(opcional)</span></label>
        <input id="sel-ref" className="input" value={referencia} onChange={(e) => setReferencia(e.target.value)} placeholder="Casa de rejas verdes, frente al parque…" />

        {error && <p className="mt-3 rounded-xl bg-red-50 px-3 py-2 text-sm font-semibold text-red-700">{error}</p>}
        <button className="btn-verde mt-5 w-full">Guardar dirección</button>
      </form>
    </div>,
    document.body,
  )
}
