// Fotos de negocios y productos: se reducen en el celular antes de subirlas,
// así pesan poco (WebP, ~100 KB) y cargan rápido.
const API = import.meta.env.VITE_API || '/api'

// Convierte la ruta guardada en una dirección que el navegador puede abrir.
export function urlFoto(foto) {
  if (!foto) return ''
  if (foto.startsWith('data:')) return foto
  return API.replace(/\/api$/, '') + foto
}

function cargar(archivo) {
  return new Promise((ok, mal) => {
    const url = URL.createObjectURL(archivo)
    const img = new Image()
    img.onload = () => ok({ img, url })
    img.onerror = () => {
      URL.revokeObjectURL(url)
      mal(new Error('No se pudo leer la imagen. Prueba con otra foto.'))
    }
    img.src = url
  })
}

// tipo 'producto': recorte cuadrado de 640 px. tipo 'negocio': horizontal 3:2 de 1200 px.
export async function prepararFoto(archivo, tipo = 'producto') {
  if (!archivo?.type?.startsWith('image/')) throw new Error('Elige un archivo de imagen.')
  const { img, url } = await cargar(archivo)
  const [ancho, alto] = tipo === 'negocio' ? [1200, 800] : [640, 640]
  const escala = Math.max(ancho / img.naturalWidth, alto / img.naturalHeight)
  const w = ancho / escala
  const h = alto / escala
  const lienzo = document.createElement('canvas')
  lienzo.width = ancho
  lienzo.height = alto
  const ctx = lienzo.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, ancho, alto)
  ctx.drawImage(img, (img.naturalWidth - w) / 2, (img.naturalHeight - h) / 2, w, h, 0, 0, ancho, alto)
  URL.revokeObjectURL(url)
  for (const calidad of [0.8, 0.65, 0.5]) {
    let datos = lienzo.toDataURL('image/webp', calidad)
    if (!datos.startsWith('data:image/webp')) datos = lienzo.toDataURL('image/jpeg', calidad)
    if (datos.length < 380_000) return datos
  }
  throw new Error('La foto es demasiado pesada. Prueba con otra.')
}
