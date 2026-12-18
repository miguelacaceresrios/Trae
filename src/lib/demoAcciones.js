import { normalizarCelular, pesos } from './constants'
// Acciones de la VISTA PREVIA (?demo): imitan al servidor en memoria para poder
// probar todo el flujo sin base de datos. Se pierden al recargar.

const NOMBRES = ['Laura Díaz', 'Pedro Castillo', 'Camila Torres', 'Andrés Ruiz', 'Sofía Herrera', 'Julián Mora']
const DIRECCIONES = ['Carrera 17 # 20-15, barrio Libertadores', 'Calle 24 # 9-31, barrio Centro', 'Calle 31 # 18-02, barrio Las Palmas']
const azar = (arr) => arr[Math.floor(Math.random() * arr.length)]

export function crearAccionesDemo(get, set) {
  const ahora = () => new Date().toISOString()
  const uid = (p) => p + Math.random().toString(36).slice(2, 8)
  let consecutivo = 1030

  const mutar = (fn) => {
    const d = structuredClone(get())
    const r = fn(d)
    set({ comercios: d.comercios, productos: d.productos, domiciliarios: d.domiciliarios, pedidos: d.pedidos, config: d.config, promociones: d.promociones, cupones: d.cupones })
    return r
  }
  const buscar = (d, id) => {
    const p = d.pedidos.find((x) => x.id === id)
    if (!p) throw new Error('Pedido no encontrado')
    return p
  }
  const pasar = (p, estado) => {
    p.estado = estado
    p.historial.push({ estado, at: ahora() })
  }
  const paraCliente = (d, p) => {
    const c = d.comercios.find((x) => x.id === p.comercioId)
    const dom = d.domiciliarios.find((x) => x.id === p.domiciliarioId)
    return { ...p, comercio: { nombre: c.nombre, emoji: c.emoji, telefono: c.telefono, nequi: c.nequi, daviplata: c.daviplata }, domiciliario: dom ? { nombre: dom.nombre, telefono: dom.telefono } : null }
  }

  const acciones = {
    // Misma lógica que validar_cupon en la base de datos.
    validarCupon(codigo, comercioId, subtotal, telefono) {
      const d = get()
      const k = d.cupones.find((c) => c.codigo === String(codigo).trim().toUpperCase())
      const hoy = new Date().toISOString().slice(0, 10)
      if (!k || !k.activo) throw new Error('Este cupón no existe o ya no está activo')
      if (k.desde && hoy < k.desde) throw new Error('Este cupón todavía no está vigente')
      if (k.hasta && hoy > k.hasta) throw new Error('Este cupón ya venció')
      if (k.comercioId && k.comercioId !== comercioId) throw new Error('Este cupón es de otro negocio')
      if (subtotal < k.minimo) throw new Error(`Este cupón aplica para compras desde ${pesos(k.minimo)}`)
      const usados = d.pedidos.filter((p) => p.cuponCodigo === k.codigo && p.estado !== 'cancelado')
      if (k.usosMax && usados.length >= k.usosMax) throw new Error('Este cupón ya se agotó')
      const tel = String(telefono || '').replace(/\D/g, '')
      if (tel && usados.filter((p) => p.cliente.telefono.replace(/\D/g, '') === tel).length >= k.usosPorCliente) {
        throw new Error('Ya usaste este cupón')
      }
      const descuento = k.tipo === 'porcentaje' ? Math.round((subtotal * Math.min(k.valor, 100)) / 100)
        : k.tipo === 'valor' ? Math.min(k.valor, subtotal) : d.config.tarifaDomicilio
      return { id: k.id, codigo: k.codigo, descuento, descripcion: k.descripcion, asume: k.asume }
    },

    crearPedido({ comercioId, items, cliente, direccion, referencia, ubicacion = null, pago, notas, cupon, acepta }) {
      return mutar((d) => {
        // Mismas reglas que crear_pedido en la base de datos.
        if (!acepta) throw new Error('Debes aceptar la política de tratamiento de datos')
        const tel = normalizarCelular(cliente.telefono)
        if (!tel) throw new Error('Revisa tu número de celular (10 dígitos, empieza por 3)')
        const suyos = d.pedidos.filter((p) => normalizarCelular(p.cliente.telefono) === tel)
        if (suyos.filter((p) => !['entregado', 'cancelado'].includes(p.estado)).length >= 2) {
          throw new Error('Ya tienes 2 pedidos en curso. Espera a que lleguen para pedir de nuevo')
        }
        if (suyos.filter((p) => Date.now() - new Date(p.creado).getTime() < 3600000).length >= 5) {
          throw new Error('Hiciste muchos pedidos en la última hora. Intenta más tarde')
        }
        cliente = { ...cliente, telefono: tel }
        const c = d.comercios.find((x) => x.id === comercioId)
        if (!c?.abierto) throw new Error('Este negocio está cerrado en este momento')
        const lineas = Object.entries(items).map(([productoId, cantidad]) => {
          const pr = d.productos.find((x) => x.id === productoId)
          return { productoId, nombre: pr.nombre, precio: pr.precio, cantidad }
        })
        const subtotal = lineas.reduce((s, l) => s + l.precio * l.cantidad, 0)
        if (c.pedidoMinimo && subtotal < c.pedidoMinimo) throw new Error(`El pedido mínimo en ${c.nombre} es ${pesos(c.pedidoMinimo)} en productos`)
        const domicilio = d.config.tarifaDomicilio
        const k = cupon ? acciones.validarCupon(cupon, comercioId, subtotal, cliente.telefono) : null
        const descuento = k?.descuento || 0
        const pedido = {
          id: uid('o'), codigo: 'TR-' + ++consecutivo, comercioId, cliente, direccion, referencia, ubicacion, pago, notas,
          descuento, cuponCodigo: k?.codigo || null, cuponAsume: k?.asume || null,
          items: lineas, subtotal, domicilio, total: subtotal + domicilio - descuento, comisionPct: c.comision,
          comision: Math.round((subtotal * c.comision) / 100), domiciliarioId: null, estado: 'realizado',
          historial: [{ estado: 'realizado', at: ahora() }], creado: ahora(),
        }
        d.pedidos.unshift(pedido)
        return pedido.id
      })
    },

    verPedidos(ids) {
      const d = get()
      const lista = ids.length ? d.pedidos.filter((p) => ids.includes(p.id)) : d.pedidos
      return (lista.length ? lista : d.pedidos).map((p) => paraCliente(d, p))
    },

    cancelarPedidoCliente(id) {
      mutar((d) => {
        const p = buscar(d, id)
        if (p.estado !== 'realizado') throw new Error('Este pedido ya no se puede cancelar')
        pasar(p, 'cancelado')
      })
    },

    cambiarEstado(id, estado) {
      mutar((d) => {
        const p = buscar(d, id)
        if (['asignado', 'recogido', 'en_camino', 'entregado'].includes(estado) && !p.domiciliarioId) {
          throw new Error('Primero asigna un domiciliario')
        }
        pasar(p, estado)
        if (estado === 'listo' && p.domiciliarioId) pasar(p, 'asignado')
      })
    },

    asignarDomiciliario(id, domiciliarioId) {
      mutar((d) => {
        const p = buscar(d, id)
        p.domiciliarioId = domiciliarioId || null
        if (domiciliarioId && p.estado === 'listo') pasar(p, 'asignado')
      })
    },

    guardarComercio(datos) {
      mutar((d) => {
        if (datos.id) Object.assign(d.comercios.find((x) => x.id === datos.id), datos)
        else d.comercios.push({ id: uid('c'), duenoId: null, abierto: true, activo: true, emoji: '🏪', comision: 8, ...datos })
      })
    },

    guardarProducto(datos) {
      mutar((d) => {
        if (datos.id) Object.assign(d.productos.find((x) => x.id === datos.id), datos)
        else d.productos.push({ id: uid('p'), activo: true, descripcion: '', ...datos })
      })
    },

    subirFoto(tabla, id, datos) {
      mutar((d) => {
        const fila = d[tabla].find((x) => x.id === id)
        if (fila) fila.foto = datos || ''
      })
    },

    eliminarProducto(id) {
      mutar((d) => {
        d.productos = d.productos.filter((x) => x.id !== id)
      })
    },

    guardarDomiciliario(datos) {
      mutar((d) => {
        if (datos.id) Object.assign(d.domiciliarios.find((x) => x.id === datos.id), datos)
        else d.domiciliarios.push({ id: uid('d'), disponible: true, activo: true, ...datos })
      })
    },

    guardarConfig(cambios) {
      mutar((d) => {
        Object.assign(d.config, cambios)
      })
    },

    guardarPromocion(datos) {
      mutar((d) => {
        if (datos.id) Object.assign(d.promociones.find((x) => x.id === datos.id), datos)
        else d.promociones.push({ id: uid('pr'), activo: true, orden: d.promociones.length, color: 'verde', ...datos })
      })
    },

    eliminarPromocion(id) {
      mutar((d) => {
        d.promociones = d.promociones.filter((x) => x.id !== id)
      })
    },

    guardarCupon(datos) {
      mutar((d) => {
        const codigo = datos.codigo?.trim().toUpperCase()
        if (!datos.id && d.cupones.some((k) => k.codigo === codigo)) throw new Error('Ya existe un cupón con ese código.')
        if (datos.id) Object.assign(d.cupones.find((x) => x.id === datos.id), datos)
        else d.cupones.unshift({ id: uid('k'), activo: true, publico: true, usosPorCliente: 1, minimo: 0, asume: 'trae', ...datos, codigo })
      })
    },

    eliminarCupon(id) {
      mutar((d) => {
        d.cupones = d.cupones.filter((x) => x.id !== id)
      })
    },

    // Crea un pedido de ejemplo para probar la alerta de "pedido nuevo".
    simularPedido(comercioId) {
      const d = get()
      const abiertos = d.comercios.filter((c) => c.activo && c.abierto)
      const c = abiertos.find((x) => x.id === comercioId) || azar(abiertos)
      const prods = d.productos.filter((p) => p.comercioId === c.id && p.activo).sort(() => Math.random() - 0.5).slice(0, 2)
      return acciones.crearPedido({
        comercioId: c.id,
        items: Object.fromEntries(prods.map((p) => [p.id, Math.max(2, Math.ceil((c.pedidoMinimo || 0) / p.precio / prods.length))])),
        cliente: { nombre: azar(NOMBRES), telefono: '31' + String(Math.floor(Math.random() * 1e8)).padStart(8, '0') },
        acepta: true,
        direccion: azar(DIRECCIONES), referencia: '', pago: 'Efectivo contra entrega', notas: '',
      })
    },
  }
  return acciones
}
