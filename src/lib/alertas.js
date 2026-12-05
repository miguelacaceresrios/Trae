// Alertas de pedidos nuevos para los paneles: sonido, vibración,
// notificación del sistema y contador en el título de la pestaña.
import { useEffect, useRef, useSyncExternalStore } from 'react'
import { toast } from './avisos'

const PREF = 'trae_sonido'
let ctx = null

// ¿El navegador ya permite reproducir sonido? (requiere un toque del usuario)
let audioListo = false
const oyentesAudio = new Set()
const marcarAudio = () => {
  const listo = ctx?.state === 'running'
  if (listo !== audioListo) {
    audioListo = listo
    oyentesAudio.forEach((l) => l())
  }
}
export const useAudioListo = () =>
  useSyncExternalStore((fn) => (oyentesAudio.add(fn), () => oyentesAudio.delete(fn)), () => audioListo)

// El navegador solo permite sonido después de un toque del usuario.
export function activarAudio() {
  try {
    ctx ??= new (window.AudioContext || window.webkitAudioContext)()
    ctx.onstatechange = marcarAudio
    if (ctx.state === 'suspended') ctx.resume().then(marcarAudio, () => {})
    marcarAudio()
  } catch {}
}

// "Ding-dong" generado (no necesita archivos de audio).
export function sonar() {
  if (!ctx) return
  const t = ctx.currentTime
  ;[[988, 0], [1319, 0.16], [988, 0.5], [1319, 0.66]].forEach(([f, d]) => {
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.type = 'sine'
    o.frequency.value = f
    g.gain.setValueAtTime(0.0001, t + d)
    g.gain.exponentialRampToValueAtTime(0.35, t + d + 0.02)
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.45)
    o.connect(g).connect(ctx.destination)
    o.start(t + d)
    o.stop(t + d + 0.5)
  })
}

const leerPref = () => {
  try {
    return localStorage.getItem(PREF) !== '0'
  } catch {
    return true
  }
}

// Preferencia global (compartida entre el botón y las alertas).
let sonidoActivo = leerPref()
const oyentes = new Set()
const suscribir = (fn) => (oyentes.add(fn), () => oyentes.delete(fn))

// Si ya estaba activado, se desbloquea con el primer toque en la página.
window.addEventListener('pointerdown', () => sonidoActivo && activarAudio(), { once: true })

export function useSonido() {
  const activo = useSyncExternalStore(suscribir, () => sonidoActivo)

  const alternar = async () => {
    const nuevo = !activo
    sonidoActivo = nuevo
    oyentes.forEach((l) => l())
    try {
      localStorage.setItem(PREF, nuevo ? '1' : '0')
    } catch {}
    if (nuevo) {
      activarAudio()
      sonar()
      if ('Notification' in window && Notification.permission === 'default') {
        try {
          await Notification.requestPermission()
        } catch {}
      }
    }
  }
  return { activo, alternar }
}

// Vigila los pedidos "realizado" (sin atender) y avisa cuando llega uno nuevo.
// Mientras haya pedidos sin atender, el sonido se repite cada 20 segundos.
export function useAlertaPedidos(pedidos, sonidoActivo) {
  const conocidos = useRef(null)
  const nuevos = pedidos.filter((p) => p.estado === 'realizado')
  const clave = nuevos.map((p) => p.id).join(',')

  useEffect(() => {
    const ids = new Set(nuevos.map((p) => p.id))
    if (conocidos.current === null) {
      conocidos.current = ids // primera carga: no alertar lo que ya estaba
      return
    }
    const recien = nuevos.filter((p) => !conocidos.current.has(p.id))
    conocidos.current = ids
    if (!recien.length) return

    const texto = recien.length === 1 ? `Nuevo pedido ${recien[0].codigo} · ${recien[0].cliente.nombre}` : `${recien.length} pedidos nuevos`
    toast(texto, 'nuevo')
    if (sonidoActivo) sonar()
    navigator.vibrate?.([200, 100, 200])
    if (document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      try {
        new Notification('TRÁE · ' + texto, { body: 'Toca para atenderlo', icon: '/icon-512.png', tag: 'trae-pedido' })
      } catch {}
    }
  }, [clave]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!nuevos.length || !sonidoActivo) return
    const t = setInterval(sonar, 20000)
    return () => clearInterval(t)
  }, [nuevos.length, sonidoActivo])

  useEffect(() => {
    const original = 'TRÁE · Saravena'
    document.title = nuevos.length ? `(${nuevos.length}) Nuevo pedido · TRÁE` : 'TRÁE · Panel'
    return () => {
      document.title = original
    }
  }, [nuevos.length])

  return nuevos.length
}
