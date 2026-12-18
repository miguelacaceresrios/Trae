// Datos de entrega del cliente, guardados en este celular (sin cuentas).
// Los usan el selector de dirección, el carrito y el perfil.
import { useSyncExternalStore } from 'react'

const CLAVE = 'trae_datos_cliente'
const EVENTO = 'trae:datos-cliente'

export function leerDatosCliente() {
  try {
    return JSON.parse(localStorage.getItem(CLAVE)) || {}
  } catch {
    return {}
  }
}

export function guardarDatosCliente(cambios) {
  try {
    localStorage.setItem(CLAVE, JSON.stringify({ ...leerDatosCliente(), ...cambios }))
  } catch {}
  cache = null
  window.dispatchEvent(new Event(EVENTO))
}

let cache = null
const instantanea = () => (cache ??= leerDatosCliente())
const suscribir = (fn) => {
  const alCambiar = () => { cache = null; fn() }
  window.addEventListener(EVENTO, alCambiar)
  window.addEventListener('storage', alCambiar)
  return () => {
    window.removeEventListener(EVENTO, alCambiar)
    window.removeEventListener('storage', alCambiar)
  }
}
export const useDatosCliente = () => useSyncExternalStore(suscribir, instantanea)

// Pide la ubicación al GPS del celular. Devuelve { lat, lng, precision }.
export function pedirUbicacion() {
  return new Promise((resolver, rechazar) => {
    if (!navigator.geolocation) return rechazar(new Error('Tu navegador no permite compartir la ubicación.'))
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolver({ lat: coords.latitude, lng: coords.longitude, precision: Math.round(coords.accuracy) }),
      (err) => rechazar(new Error(err.code === 1
        ? 'No diste permiso para ver tu ubicación. Puedes activarlo en el navegador o escribir bien la dirección.'
        : 'No pudimos encontrar tu ubicación. Intenta de nuevo al aire libre o escribe bien la dirección.')),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
    )
  })
}
