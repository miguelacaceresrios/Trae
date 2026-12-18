// Conexión con el servidor propio de TRÁE (carpeta server/).
// Mismas funciones que la vista previa: las pantallas no cambian.
const API = import.meta.env.VITE_API || '/api'
const CLAVE_TOKEN = 'trae_token'

let token = (() => {
  try {
    return localStorage.getItem(CLAVE_TOKEN)
  } catch {
    return null
  }
})()
const guardarToken = (t) => {
  token = t
  try {
    if (t) localStorage.setItem(CLAVE_TOKEN, t)
    else localStorage.removeItem(CLAVE_TOKEN)
  } catch {}
}

async function llamar(ruta, cuerpo) {
  let r
  try {
    r = await fetch(API + ruta, {
      method: cuerpo === undefined ? 'GET' : 'POST',
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    })
  } catch {
    throw new Error('Sin conexión con TRÁE. Revisa tu internet e intenta de nuevo.')
  }
  const datos = await r.json().catch(() => ({}))
  if (r.status === 401 && token && !ruta.startsWith('/auth/')) guardarToken(null)
  if (!r.ok) throw new Error(datos.error || 'Algo salió mal. Intenta de nuevo.')
  return datos
}

export function crearAccionesServidor(set, refrescar) {
  // Cambios hechos desde este dispositivo: se recarga enseguida (el servidor también avisa por SSE).
  const yRecargar = (p) => p.then((r) => (refrescar(), r))
  const guardar = (tabla) => (datos) => yRecargar(llamar(`/guardar/${tabla}`, datos))
  const eliminar = (tabla) => (id) => yRecargar(llamar(`/eliminar/${tabla}`, { id }))

  return {
    async cargar() {
      const e = await llamar('/estado')
      set({ listo: true, error: null, ...e })
    },

    // Avisos en tiempo real del servidor. Se reconecta solo si se cae.
    escuchar() {
      const fuente = new EventSource(`${API}/eventos`)
      fuente.addEventListener('cambio', refrescar)
      return fuente
    },

    // Cliente
    crearPedido: (d) => yRecargar(llamar('/pedidos', d).then((r) => r.id)),
    validarCupon: (codigo, comercioId, subtotal, telefono) => llamar('/cupones/validar', { codigo, comercioId, subtotal, telefono }),
    verPedidos: (ids) => llamar('/pedidos/ver', { ids }),
    cancelarPedidoCliente: (id) => llamar(`/pedidos/${id}/cancelar`, {}),

    // Sesión
    async iniciarSesion(email, password) {
      const r = await llamar('/auth/login', { email, password })
      guardarToken(r.token)
      refrescar()
    },
    async cerrarSesion() {
      try {
        await llamar('/auth/logout', {})
      } catch {}
      guardarToken(null)
      refrescar()
    },
    async registrarComercio({ email, password, nombre, telefono, comercio }) {
      const r = await llamar('/auth/registro-comercio', { email, password, nombre, telefono, comercio })
      guardarToken(r.token)
      refrescar()
      return true
    },

    // Paneles
    cambiarEstado: (id, estado) => yRecargar(llamar(`/pedidos/${id}/estado`, { estado })),
    asignarDomiciliario: (id, domiciliarioId) => yRecargar(llamar(`/pedidos/${id}/domiciliario`, { domiciliarioId: domiciliarioId || null })),
    guardarComercio: guardar('comercios'),
    guardarProducto: guardar('productos'),
    eliminarProducto: eliminar('productos'),
    guardarDomiciliario: guardar('domiciliarios'),
    guardarPromocion: guardar('promociones'),
    eliminarPromocion: eliminar('promociones'),
    guardarCupon: guardar('cupones'),
    eliminarCupon: eliminar('cupones'),
    guardarConfig: (c) => yRecargar(llamar('/config', c)),
    subirFoto: (tabla, id, datos) => yRecargar(llamar(`/fotos/${tabla}/${id}`, { datos: datos || '' })),
    restablecerClave: (comercioId) => llamar('/usuarios/restablecer', { comercioId }),
  }
}
