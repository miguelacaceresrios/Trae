// Administración de promociones (banners) y cupones.
// Las promociones se negocian con cada negocio; aquí se cargan y se activan.
import { useState } from 'react'
import { Megaphone, Pencil, Plus, TicketPercent, Trash2 } from 'lucide-react'
import { eliminarCupon, eliminarPromocion, guardarCupon, guardarPromocion, intentar } from '../../lib/db'
import { beneficioCupon, enPromo, pesos, vigente } from '../../lib/constants'
import { confirmar } from '../../lib/avisos'
import { Interruptor, Tabs, Vacio } from '../../components/ui'
import { COLORES_PROMO, CuponTicket, PromoBanner } from '../../components/promo'
import { Titulo } from '../../components/panel'

const MUESTRA = { verde: 'bg-trae-verde', amarillo: 'bg-trae-amarillo', azul: 'bg-trae-azul', rojo: 'bg-[#f04438]', morado: 'bg-[#7c3aed]' }

export default function AdminPromos({ db }) {
  const [vista, setVista] = useState('banners')
  const ofertas = db.productos.filter(enPromo).length
  return (
    <>
      <Titulo>Promociones</Titulo>
      <p className="-mt-2 mb-4 text-sm text-suave">
        Carga aquí lo que acuerdes con cada negocio. Hay {ofertas} producto(s) con precio de oferta; esos los marca cada negocio (o tú desde "Gestionar").
      </p>
      <Tabs actual={vista} onChange={setVista} tabs={[['banners', 'Banners'], ['cupones', 'Cupones']]} />
      {vista === 'banners' ? <Banners db={db} /> : <Cupones db={db} />}
    </>
  )
}

// ---------- Banners ----------

const PROMO_VACIA = { comercioId: '', titulo: '', descripcion: '', etiqueta: '', color: 'verde', desde: '', hasta: '' }

function Banners({ db }) {
  const [f, setF] = useState(null) // null = formulario cerrado
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const comercio = (id) => db.comercios.find((c) => c.id === id)

  const guardar = (e) => {
    e.preventDefault()
    const { id, comercioId, titulo, descripcion, etiqueta, color, desde, hasta } = f
    intentar(async () => {
      await guardarPromocion({
        ...(id && { id }), comercioId: comercioId || null, titulo: titulo.trim(), descripcion: descripcion.trim(),
        etiqueta: etiqueta.trim(), color, desde: desde || null, hasta: hasta || null,
      })
      setF(null)
    }, id ? 'Promoción actualizada' : 'Promoción creada')
  }

  return (
    <>
      {!f && <button className="btn-verde mb-4" onClick={() => setF(PROMO_VACIA)}><Plus className="size-4" /> Nueva promoción</button>}

      {f && (
        <form onSubmit={guardar} className="card mb-5 grid animate-entrar gap-4 p-5 lg:grid-cols-2">
          <div className="space-y-3">
            <p className="font-black">{f.id ? 'Editar promoción' : 'Nueva promoción'}</p>
            <select className="input" value={f.comercioId || ''} onChange={set('comercioId')} aria-label="Negocio">
              <option value="">Promoción de TRÁE (general)</option>
              {db.comercios.filter((c) => c.activo).map((c) => <option key={c.id} value={c.id}>{c.emoji} {c.nombre}</option>)}
            </select>
            <div className="grid grid-cols-[7rem_1fr] gap-2">
              <input className="input text-center font-black" placeholder="2x1" maxLength={10} value={f.etiqueta} onChange={set('etiqueta')} aria-label="Etiqueta grande" />
              <input className="input" placeholder="Título (ej: Martes de hamburguesa)" required value={f.titulo} onChange={set('titulo')} aria-label="Título" />
            </div>
            <input className="input" placeholder="Descripción corta" value={f.descripcion} onChange={set('descripcion')} aria-label="Descripción" />
            <div className="flex items-center gap-2">
              <span className="text-sm font-bold">Color</span>
              {COLORES_PROMO.map((c) => (
                <button
                  type="button"
                  key={c}
                  onClick={() => setF({ ...f, color: c })}
                  className={`size-8 rounded-full ${MUESTRA[c]} ${f.color === c ? 'ring-4 ring-trae-azul/30 ring-offset-2' : ''}`}
                  aria-label={`Color ${c}`}
                />
              ))}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs font-bold">Desde<input type="date" className="input mt-1" value={f.desde || ''} onChange={set('desde')} /></label>
              <label className="text-xs font-bold">Hasta<input type="date" className="input mt-1" value={f.hasta || ''} onChange={set('hasta')} /></label>
            </div>
            <div className="flex gap-2">
              <button className="btn-verde flex-1">Guardar</button>
              <button type="button" className="btn-borde" onClick={() => setF(null)}>Cancelar</button>
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-suave">Así se verá</p>
            <PromoBanner promo={{ ...f, titulo: f.titulo || 'Título de la promoción' }} comercio={comercio(f.comercioId)} />
          </div>
        </form>
      )}

      {!db.promociones.length && <Vacio icono={Megaphone} titulo="Sin promociones">Crea la primera después de hablar con un negocio.</Vacio>}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {db.promociones.map((p) => (
          <div key={p.id} className={`space-y-2 ${vigente(p) ? '' : 'opacity-50'}`}>
            <PromoBanner promo={p} comercio={comercio(p.comercioId)} />
            <div className="flex items-center gap-2 px-1">
              <Interruptor activo={p.activo} etiqueta="Promoción activa" onChange={(v) => intentar(() => guardarPromocion({ id: p.id, activo: v }), v ? 'Promoción activada' : 'Promoción pausada')} />
              <span className="flex-1 text-xs font-bold text-suave">{vigente(p) ? 'Visible' : p.activo ? 'Fuera de fechas' : 'Pausada'}</span>
              <button className="btn-icono size-9 text-suave hover:bg-white" onClick={() => setF({ ...PROMO_VACIA, ...p, comercioId: p.comercioId || '' })} aria-label="Editar"><Pencil className="size-4" /></button>
              <button
                className="btn-icono size-9 text-red-600 hover:bg-red-50"
                aria-label="Eliminar"
                onClick={async () => (await confirmar('¿Eliminar esta promoción?', { aceptar: 'Eliminar', peligro: true })) && intentar(() => eliminarPromocion(p.id), 'Promoción eliminada')}
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </>
  )
}

// ---------- Cupones ----------

const CUPON_VACIO = { codigo: '', descripcion: '', tipo: 'porcentaje', valor: 10, comercioId: '', minimo: 0, usosMax: '', usosPorCliente: 1, asume: 'trae', publico: true, hasta: '' }

function Cupones({ db }) {
  const [f, setF] = useState(null)
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value })
  const usos = (codigo) => db.pedidos.filter((p) => p.cuponCodigo === codigo && p.estado !== 'cancelado')

  const guardar = (e) => {
    e.preventDefault()
    intentar(async () => {
      await guardarCupon({
        ...(f.id && { id: f.id }),
        codigo: f.codigo, descripcion: f.descripcion.trim(), tipo: f.tipo, valor: f.tipo === 'domicilio' ? 0 : Number(f.valor),
        comercioId: f.comercioId || null, minimo: Number(f.minimo) || 0, usosMax: f.usosMax ? Number(f.usosMax) : null,
        usosPorCliente: Number(f.usosPorCliente) || 1, asume: f.asume, publico: f.publico, hasta: f.hasta || null,
      })
      setF(null)
    }, f.id ? 'Cupón actualizado' : 'Cupón creado')
  }

  return (
    <>
      {!f && <button className="btn-verde mb-4" onClick={() => setF(CUPON_VACIO)}><Plus className="size-4" /> Nuevo cupón</button>}

      {f && (
        <form onSubmit={guardar} className="card mb-5 grid animate-entrar gap-4 p-5 lg:grid-cols-2">
          <div className="grid gap-3 sm:grid-cols-2">
            <p className="font-black sm:col-span-2">{f.id ? 'Editar cupón' : 'Nuevo cupón'}</p>
            <label className="text-xs font-bold">Código
              <input className="input mt-1 font-mono font-black uppercase tracking-wider" required minLength={3} maxLength={20} disabled={Boolean(f.id)} value={f.codigo} onChange={(e) => setF({ ...f, codigo: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })} placeholder="TRAE10" />
            </label>
            <label className="text-xs font-bold">Tipo
              <select className="input mt-1" value={f.tipo} onChange={set('tipo')}>
                <option value="porcentaje">% de descuento</option>
                <option value="valor">Valor fijo ($)</option>
                <option value="domicilio">Domicilio gratis</option>
              </select>
            </label>
            {f.tipo !== 'domicilio' && (
              <label className="text-xs font-bold">{f.tipo === 'porcentaje' ? 'Porcentaje' : 'Valor en pesos'}
                <input className="input mt-1" type="number" min="1" max={f.tipo === 'porcentaje' ? 100 : undefined} step={f.tipo === 'porcentaje' ? 1 : 500} required value={f.valor} onChange={set('valor')} />
              </label>
            )}
            <label className="text-xs font-bold">Compra mínima ($)
              <input className="input mt-1" type="number" min="0" step="1000" value={f.minimo} onChange={set('minimo')} />
            </label>
            <label className="text-xs font-bold sm:col-span-2">Descripción
              <input className="input mt-1" value={f.descripcion} onChange={set('descripcion')} placeholder="10% en tu pedido de fin de semana" />
            </label>
            <label className="text-xs font-bold">Negocio
              <select className="input mt-1" value={f.comercioId || ''} onChange={set('comercioId')}>
                <option value="">Todos los negocios</option>
                {db.comercios.filter((c) => c.activo).map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
              </select>
            </label>
            <label className="text-xs font-bold">¿Quién pone el descuento?
              <select className="input mt-1" value={f.asume} onChange={set('asume')}>
                <option value="trae">TRÁE</option>
                <option value="comercio">El negocio</option>
              </select>
            </label>
            <label className="text-xs font-bold">Usos totales (vacío = sin límite)
              <input className="input mt-1" type="number" min="1" value={f.usosMax ?? ''} onChange={set('usosMax')} />
            </label>
            <label className="text-xs font-bold">Usos por celular
              <input className="input mt-1" type="number" min="1" value={f.usosPorCliente} onChange={set('usosPorCliente')} />
            </label>
            <label className="text-xs font-bold">Vence
              <input className="input mt-1" type="date" value={f.hasta || ''} onChange={set('hasta')} />
            </label>
            <label className="flex items-center gap-2 self-end pb-3 text-sm font-bold">
              <Interruptor activo={f.publico} etiqueta="Visible para todos" onChange={(v) => setF({ ...f, publico: v })} />
              {f.publico ? 'Visible en Promos' : 'Solo con el código'}
            </label>
            <div className="flex gap-2 sm:col-span-2">
              <button className="btn-verde flex-1">Guardar cupón</button>
              <button type="button" className="btn-borde" onClick={() => setF(null)}>Cancelar</button>
            </div>
          </div>
          <div>
            <p className="mb-2 text-xs font-extrabold uppercase tracking-wide text-suave">Así lo verá el cliente</p>
            <CuponTicket cupon={{ ...f, codigo: f.codigo || 'CÓDIGO', valor: Number(f.valor) || 0, minimo: Number(f.minimo) || 0 }} comercio={db.comercios.find((c) => c.id === f.comercioId)} />
            <p className="mt-3 text-xs text-suave">
              {f.asume === 'trae'
                ? 'TRÁE asume el descuento: al liquidar, se le reconoce al negocio (o al domiciliario si es domicilio gratis).'
                : 'El negocio asume el descuento: recibe el valor del pedido ya con descuento.'}
            </p>
          </div>
        </form>
      )}

      {!db.cupones.length && <Vacio icono={TicketPercent} titulo="Sin cupones" />}
      <div className="grid gap-3 lg:grid-cols-2">
        {db.cupones.map((k) => {
          const usados = usos(k.codigo)
          return (
            <div key={k.id} className="space-y-2">
              <CuponTicket cupon={k} comercio={db.comercios.find((c) => c.id === k.comercioId)} apagado={!vigente(k)} />
              <div className="flex flex-wrap items-center gap-2 px-1 text-xs font-bold text-suave">
                <Interruptor activo={k.activo} etiqueta="Cupón activo" onChange={(v) => intentar(() => guardarCupon({ id: k.id, activo: v }), v ? 'Cupón activado' : 'Cupón pausado')} />
                <span>{k.publico ? 'Público' : 'Privado'}</span>·
                <span>{usados.length}{k.usosMax ? `/${k.usosMax}` : ''} usos</span>·
                <span>−{pesos(usados.reduce((s, p) => s + p.descuento, 0))}</span>·
                <span>asume {k.asume === 'trae' ? 'TRÁE' : 'negocio'}</span>
                <span className="flex-1" />
                <button className="btn-icono size-9 hover:bg-white" onClick={() => setF({ ...CUPON_VACIO, ...k, comercioId: k.comercioId || '', usosMax: k.usosMax ?? '' })} aria-label={`Editar ${k.codigo}`}><Pencil className="size-4" /></button>
                <button
                  className="btn-icono size-9 text-red-600 hover:bg-red-50"
                  aria-label={`Eliminar ${k.codigo}`}
                  onClick={async () => (await confirmar(`¿Eliminar el cupón ${k.codigo}?`, { detalle: `${beneficioCupon(k)}. Los pedidos que ya lo usaron no cambian.`, aceptar: 'Eliminar', peligro: true })) && intentar(() => eliminarCupon(k.id), 'Cupón eliminado')}
                >
                  <Trash2 className="size-4" />
                </button>
              </div>
            </div>
          )
        })}
      </div>
    </>
  )
}
