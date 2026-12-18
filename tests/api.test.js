// Pruebas de la API del servidor propio: reglas del negocio, permisos y antiabuso.
// Cada corrida usa una base de datos temporal; nunca toca server/datos.
import { after, before, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { existsSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { ADMIN, celularNuevo, diaCO, ipNueva, levantarServidor } from './ayuda.js'

let srv, api, admin
let espiga, fogon, drogueria // negocios sembrados
let pan, jugo, pollo // productos sembrados
const TARIFA = 4000

before(async () => {
  srv = await levantarServidor()
  api = srv.api
  const r = await api('/auth/login', { cuerpo: ADMIN })
  admin = r.datos.token
  const { datos } = await api('/estado')
  const negocio = (n) => datos.comercios.find((c) => c.nombre === n)
  const producto = (n) => datos.productos.find((p) => p.nombre === n)
  espiga = negocio('Panadería La Espiga')
  fogon = negocio('Asadero El Fogón')
  drogueria = negocio('Droguería Central')
  pan = producto('Pan francés x5')
  jugo = producto('Jugo natural en agua')
  pollo = producto('Pollo asado entero')
})
after(() => srv?.apagar())

// Pedido válido en la panadería (sin mínimo); `extra` reemplaza lo que haga falta.
const datosPedido = (extra = {}) => ({
  acepta: true,
  comercioId: espiga.id,
  items: { [pan.id]: 2 },
  cliente: { nombre: 'Cliente Prueba', telefono: celularNuevo() },
  direccion: 'Calle 1 # 2-3',
  ...extra,
})
const pedir = (extra, opciones) => api('/pedidos', { cuerpo: datosPedido(extra), ...opciones })
const verPedido = async (id) => (await api('/pedidos/ver', { cuerpo: { ids: [id] } })).datos[0]
const pedidoAdmin = async (id) => (await api('/estado', { token: admin })).datos.pedidos.find((p) => p.id === id)
const cambiar = (id, estado, token) => api(`/pedidos/${id}/estado`, { cuerpo: { estado }, token })

// Registra un negocio, lo aprueba y le crea un producto. Devuelve { token, comercio, producto }.
async function negocioNuevo(nombre = 'Negocio de prueba') {
  const email = `n${Math.random().toString(36).slice(2)}@prueba.test`
  const r = await api('/auth/registro-comercio', {
    cuerpo: { email, password: 'clave123', nombre: 'Dueño', telefono: celularNuevo(), comercio: { nombre, categoria: 'Otros', direccion: 'Calle 9' } },
  })
  assert.equal(r.estado, 201)
  const token = r.datos.token
  const est = (await api('/estado', { token })).datos
  const comercio = est.comercios.find((c) => c.duenoId === est.sesion.user.id)
  await api('/guardar/comercios', { cuerpo: { id: comercio.id, activo: true }, token: admin })
  const p = await api('/guardar/productos', { cuerpo: { comercioId: comercio.id, nombre: 'Producto X', precio: 10000 }, token })
  assert.equal(p.estado, 200)
  return { token, comercio, productoId: p.datos.id }
}

// ---------------------------------------------------------------------------

describe('Servidor', () => {
  test('salud responde ok', async () => {
    const r = await api('/salud')
    assert.equal(r.estado, 200)
    assert.equal(r.datos.ok, true)
  })

  test('envía cabeceras de seguridad', async () => {
    const r = await api('/salud')
    assert.equal(r.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(r.headers.get('x-frame-options'), 'DENY')
  })

  test('ruta desconocida da 404', async () => {
    assert.equal((await api('/no-existe')).estado, 404)
  })

  test('JSON inválido da 400', async () => {
    const r = await api('/pedidos', { crudo: '{esto no es json' })
    assert.equal(r.estado, 400)
    assert.equal(r.datos.error, 'Solicitud inválida')
  })

  test('cuerpo demasiado grande da 413', async () => {
    const r = await api('/pedidos/ver', { crudo: JSON.stringify({ x: 'a'.repeat(150_000) }) })
    assert.equal(r.estado, 413)
  })

  test('hace un respaldo al arrancar', () => {
    const carpeta = join(srv.datos, 'respaldos')
    assert.ok(existsSync(carpeta))
    assert.ok(readdirSync(carpeta).some((f) => /^trae-\d{4}-\d{2}-\d{2}\.db$/.test(f)))
  })

  test('copia el respaldo a la carpeta externa configurada', () => {
    const copia = join(srv.datos, 'copia-externa')
    assert.ok(existsSync(copia))
    assert.ok(readdirSync(copia).some((f) => /^trae-\d{4}-\d{2}-\d{2}\.db$/.test(f)))
  })

  test('avisa cambios en tiempo real (SSE)', async () => {
    const corte = new AbortController()
    const r = await fetch(`${srv.base}/api/eventos`, { signal: corte.signal })
    assert.equal(r.headers.get('content-type'), 'text/event-stream')
    const lector = r.body.getReader()
    const recibido = (async () => {
      let texto = ''
      while (!texto.includes('event: cambio')) texto += new TextDecoder().decode((await lector.read()).value)
      return true
    })()
    await new Promise((ok) => setTimeout(ok, 100))
    await pedir()
    const ok = await Promise.race([recibido, new Promise((ok) => setTimeout(() => ok(false), 3000))])
    corte.abort()
    assert.ok(ok, 'no llegó el evento de cambio')
  })
})

describe('Estado público', () => {
  test('sin sesión no expone pedidos, domiciliarios ni sesión', async () => {
    const { datos } = await api('/estado')
    assert.equal(datos.sesion, null)
    assert.equal(datos.perfil, null)
    assert.deepEqual(datos.pedidos, [])
    assert.deepEqual(datos.domiciliarios, [])
    assert.equal(datos.config.tarifaDomicilio, TARIFA)
  })

  test('solo muestra negocios activos', async () => {
    await api('/auth/registro-comercio', {
      cuerpo: { email: 'pendiente@prueba.test', password: 'clave123', comercio: { nombre: 'Negocio Pendiente' } },
    })
    const publico = (await api('/estado')).datos.comercios.map((c) => c.nombre)
    const deAdmin = (await api('/estado', { token: admin })).datos.comercios.map((c) => c.nombre)
    assert.ok(!publico.includes('Negocio Pendiente'))
    assert.ok(deAdmin.includes('Negocio Pendiente'))
  })

  test('cupones privados no aparecen al público', async () => {
    await api('/guardar/cupones', { cuerpo: { codigo: 'SECRETO1', tipo: 'valor', valor: 1000, publico: false }, token: admin })
    const publico = (await api('/estado')).datos.cupones.map((k) => k.codigo)
    const deAdmin = (await api('/estado', { token: admin })).datos.cupones.map((k) => k.codigo)
    assert.ok(!publico.includes('SECRETO1'))
    assert.ok(deAdmin.includes('SECRETO1'))
  })
})

describe('Sesión', () => {
  test('contraseña incorrecta da 401', async () => {
    const r = await api('/auth/login', { cuerpo: { email: ADMIN.email, password: 'mala' } })
    assert.equal(r.estado, 401)
  })

  test('correo en mayúsculas también entra', async () => {
    const r = await api('/auth/login', { cuerpo: { email: ADMIN.email.toUpperCase(), password: ADMIN.password } })
    assert.equal(r.estado, 200)
  })

  test('el token del admin da rol admin', async () => {
    const { datos } = await api('/estado', { token: admin })
    assert.equal(datos.perfil.rol, 'admin')
  })

  test('cerrar sesión invalida el token', async () => {
    const { datos } = await api('/auth/login', { cuerpo: ADMIN })
    await api('/auth/logout', { cuerpo: {}, token: datos.token })
    assert.equal((await api('/estado', { token: datos.token })).datos.sesion, null)
  })

  test('token inventado no da acceso', async () => {
    const r = await api('/guardar/cupones', { cuerpo: { codigo: 'HACK1', tipo: 'valor' }, token: 'f'.repeat(64) })
    assert.equal(r.estado, 401)
  })

  test('frena intentos de login repetidos (10 por IP)', async () => {
    const ip = ipNueva()
    for (let i = 0; i < 10; i++) await api('/auth/login', { cuerpo: { email: 'x@y.co', password: 'nada' }, ip })
    assert.equal((await api('/auth/login', { cuerpo: ADMIN, ip })).estado, 429)
  })

  test('registro rechaza correo inválido, clave corta y correo repetido', async () => {
    const reg = (email, password) => api('/auth/registro-comercio', { cuerpo: { email, password, comercio: { nombre: 'X' } } })
    assert.equal((await reg('no-es-correo', 'clave123')).estado, 400)
    assert.equal((await reg('corta@prueba.test', '123')).estado, 400)
    assert.equal((await reg(ADMIN.email, 'clave123')).estado, 400)
  })

  test('frena registros repetidos (5 por IP)', async () => {
    const ip = ipNueva()
    for (let i = 0; i < 5; i++) await api('/auth/registro-comercio', { cuerpo: { email: 'malo', password: 'x' }, ip })
    const r = await api('/auth/registro-comercio', { cuerpo: { email: 'bueno@prueba.test', password: 'clave123' }, ip })
    assert.equal(r.estado, 429)
  })
})

describe('Crear pedido', () => {
  test('crea el pedido y calcula todo en el servidor', async () => {
    const r = await pedir({ items: { [pan.id]: 3 }, total: 1, subtotal: 1, precio: 1 })
    assert.equal(r.estado, 201)
    const p = await pedidoAdmin(r.datos.id)
    assert.match(p.codigo, /^TR-\d+$/)
    assert.equal(p.estado, 'realizado')
    assert.equal(p.subtotal, pan.precio * 3)
    assert.equal(p.domicilio, TARIFA)
    assert.equal(p.total, pan.precio * 3 + TARIFA)
    assert.equal(p.comision, Math.round((pan.precio * 3 * espiga.comision) / 100))
    assert.equal(p.items[0].nombre, pan.nombre)
  })

  test('los códigos son consecutivos', async () => {
    const a = await pedidoAdmin((await pedir()).datos.id)
    const b = await pedidoAdmin((await pedir()).datos.id)
    assert.equal(Number(b.codigo.slice(3)), Number(a.codigo.slice(3)) + 1)
  })

  test('acepta el celular con +57 y lo guarda en 10 dígitos', async () => {
    const tel = celularNuevo()
    const r = await pedir({ cliente: { nombre: 'Ana', telefono: `+57 ${tel.slice(0, 3)} ${tel.slice(3)}` } })
    assert.equal(r.estado, 201)
    assert.equal((await pedidoAdmin(r.datos.id)).cliente.telefono, tel)
  })

  const rechazos = [
    ['sin aceptar la política', { acepta: false }, /política/],
    ['celular inválido', { cliente: { nombre: 'Ana', telefono: '12345' } }, /celular/],
    ['celular fijo (no empieza por 3)', { cliente: { nombre: 'Ana', telefono: '6017654321' } }, /celular/],
    ['sin nombre', { cliente: { nombre: '  ', telefono: '3001112233' } }, /Faltan datos/],
    ['sin dirección', { direccion: '' }, /Faltan datos/],
    ['negocio inexistente', { comercioId: 'no-existe' }, /no está disponible/],
    ['carrito vacío', { items: {} }, /vacío/],
    ['cantidad cero', { items: { x: 0 } }, /Cantidad/],
    ['cantidad 100', { items: { x: 100 } }, /Cantidad/],
    ['producto inexistente', { items: { 'no-existe': 1 } }, /ya no está disponible/],
    ['ubicación con texto', { ubicacion: { lat: 'aquí', lng: 2 } }, /ubicación/],
    ['ubicación fuera del planeta', { ubicacion: { lat: 120, lng: -72 } }, /ubicación/],
  ]
  for (const [nombre, extra, error] of rechazos) {
    test(`rechaza: ${nombre}`, async () => {
      const cuerpo = { ...extra }
      if (cuerpo.items && 'x' in cuerpo.items) cuerpo.items = { [pan.id]: cuerpo.items.x }
      const r = await pedir(cuerpo)
      assert.equal(r.estado, 400)
      assert.match(r.datos.error, error)
    })
  }

  test('rechaza negocio cerrado', async () => {
    const r = await pedir({ comercioId: drogueria.id, items: {} })
    assert.match(r.datos.error, /cerrado/)
  })

  test('rechaza producto de otro negocio', async () => {
    const r = await pedir({ items: { [pollo.id]: 1 } })
    assert.match(r.datos.error, /ya no está disponible/)
  })

  test('respeta el pedido mínimo del negocio', async () => {
    assert.ok(fogon.pedidoMinimo > jugo.precio)
    const r = await pedir({ comercioId: fogon.id, items: { [jugo.id]: 1 } })
    assert.equal(r.estado, 400)
    assert.match(r.datos.error, /pedido mínimo/)
    const ok = await pedir({ comercioId: fogon.id, items: { [pollo.id]: 1 } })
    assert.equal(ok.estado, 201)
  })

  test('máximo 2 pedidos en curso por celular', async () => {
    const tel = celularNuevo()
    const cliente = { nombre: 'Ana', telefono: tel }
    assert.equal((await pedir({ cliente })).estado, 201)
    assert.equal((await pedir({ cliente })).estado, 201)
    const r = await pedir({ cliente })
    assert.equal(r.estado, 400)
    assert.match(r.datos.error, /2 pedidos en curso/)
  })

  test('máximo 5 pedidos por hora por celular (aunque se cancelen)', async () => {
    const cliente = { nombre: 'Ana', telefono: celularNuevo() }
    for (let i = 0; i < 5; i++) {
      const r = await pedir({ cliente })
      assert.equal(r.estado, 201)
      await api(`/pedidos/${r.datos.id}/cancelar`, { cuerpo: {} })
    }
    const r = await pedir({ cliente })
    assert.match(r.datos.error, /última hora/)
  })

  test('máximo 12 pedidos por hora por IP', async () => {
    const ip = ipNueva()
    for (let i = 0; i < 12; i++) await pedir({ items: {} }, { ip })
    assert.equal((await pedir({}, { ip })).estado, 429)
  })
})

describe('Pin en el mapa', () => {
  test('guarda la ubicación del GPS redondeada', async () => {
    const r = await pedir({ ubicacion: { lat: 4.6097102345, lng: -74.0817500987 } })
    assert.equal(r.estado, 201)
    assert.deepEqual((await pedidoAdmin(r.datos.id)).ubicacion, { lat: 4.60971, lng: -74.08175 })
  })

  test('sin pin el pedido sale igual', async () => {
    const r = await pedir()
    assert.equal((await pedidoAdmin(r.datos.id)).ubicacion, null)
  })

  test('el enlace de seguimiento no muestra las coordenadas', async () => {
    const { datos } = await pedir({ ubicacion: { lat: 4.6, lng: -74.1 } })
    assert.equal((await verPedido(datos.id)).ubicacion, true)
  })
})

describe('Fotos', () => {
  // WebP mínimo válido (cabecera RIFF....WEBP) y un JPEG mínimo.
  const webp = 'data:image/webp;base64,' + Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBPVP8 '), Buffer.alloc(20)]).toString('base64')
  const jpeg = 'data:image/jpeg;base64,' + Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0]).toString('base64')
  const ver = async (token) => (await api('/estado', { token })).datos

  test('el dueño sube la foto de su producto y se puede descargar', async () => {
    const n = await negocioNuevo('Negocio con fotos')
    const r = await api(`/fotos/productos/${n.productoId}`, { cuerpo: { datos: webp }, token: n.token })
    assert.equal(r.estado, 200)
    assert.match(r.datos.foto, /^\/api\/fotos\/[\w-]+\.webp\?v=/)
    assert.equal((await ver()).productos.find((p) => p.id === n.productoId).foto, r.datos.foto)
    const img = await fetch(srv.base + r.datos.foto)
    assert.equal(img.status, 200)
    assert.equal(img.headers.get('content-type'), 'image/webp')
    assert.ok(existsSync(join(srv.datos, 'fotos', `${n.productoId}.webp`)))
  })

  test('foto del negocio en JPEG y luego quitarla', async () => {
    const n = await negocioNuevo('Negocio portada')
    const r = await api(`/fotos/comercios/${n.comercio.id}`, { cuerpo: { datos: jpeg }, token: n.token })
    assert.equal(r.estado, 200)
    assert.match(r.datos.foto, /\.jpg\?v=/)
    const q = await api(`/fotos/comercios/${n.comercio.id}`, { cuerpo: { datos: '' }, token: n.token })
    assert.equal(q.datos.foto, '')
    assert.equal((await ver()).comercios.find((c) => c.id === n.comercio.id).foto, '')
    assert.ok(!existsSync(join(srv.datos, 'fotos', `${n.comercio.id}.jpg`)))
  })

  test('otro negocio o alguien sin sesión no puede cambiarla', async () => {
    const a = await negocioNuevo('Negocio A')
    const b = await negocioNuevo('Negocio B')
    assert.equal((await api(`/fotos/productos/${a.productoId}`, { cuerpo: { datos: webp }, token: b.token })).estado, 403)
    assert.equal((await api(`/fotos/comercios/${a.comercio.id}`, { cuerpo: { datos: webp }, token: b.token })).estado, 403)
    assert.equal((await api(`/fotos/productos/${a.productoId}`, { cuerpo: { datos: webp } })).estado, 401)
    assert.equal((await api(`/fotos/productos/${a.productoId}`, { cuerpo: { datos: webp }, token: admin })).estado, 200)
  })

  test('rechaza lo que no es imagen o es muy pesado', async () => {
    const n = await negocioNuevo('Negocio filtros')
    const subir = (datos) => api(`/fotos/productos/${n.productoId}`, { cuerpo: { datos }, token: n.token })
    assert.equal((await subir('data:image/svg+xml;base64,PHN2Zz4=')).estado, 400)
    assert.equal((await subir('data:image/webp;base64,' + Buffer.from('<script>').toString('base64'))).estado, 400)
    assert.equal((await subir('data:image/jpeg;base64,' + Buffer.alloc(320_000, 0xff).toString('base64'))).estado, 400)
    assert.equal((await api('/fotos/usuarios/x', { cuerpo: { datos: webp }, token: admin })).estado, 404)
    assert.equal((await api('/fotos/..%2Ftrae.db')).estado, 404)
  })

  test('la foto no se puede cambiar por el guardado normal', async () => {
    const n = await negocioNuevo('Negocio guardar')
    await api('/guardar/productos', { cuerpo: { id: n.productoId, foto: 'https://otro.sitio/x.png' }, token: n.token })
    assert.equal((await ver()).productos.find((p) => p.id === n.productoId).foto, '')
  })

  test('al eliminar el producto se borra su foto', async () => {
    const n = await negocioNuevo('Negocio borrar')
    await api(`/fotos/productos/${n.productoId}`, { cuerpo: { datos: webp }, token: n.token })
    await api('/eliminar/productos', { cuerpo: { id: n.productoId }, token: n.token })
    assert.ok(!existsSync(join(srv.datos, 'fotos', `${n.productoId}.webp`)))
  })
})

describe('Seguimiento del cliente', () => {
  test('oculta el celular y la comisión', async () => {
    const tel = celularNuevo()
    const { datos } = await pedir({ cliente: { nombre: 'Ana', telefono: tel } })
    const p = await verPedido(datos.id)
    assert.equal(p.cliente.telefono, `${tel.slice(0, 3)} *** ${tel.slice(-4)}`)
    assert.equal(p.comision, undefined)
    assert.equal(p.comisionPct, undefined)
    assert.equal(p.comercio.nombre, espiga.nombre)
    assert.equal(p.domiciliario, null)
  })

  test('lista vacía o ids inexistentes devuelven []', async () => {
    assert.deepEqual((await api('/pedidos/ver', { cuerpo: { ids: [] } })).datos, [])
    assert.deepEqual((await api('/pedidos/ver', { cuerpo: { ids: ['no-existe'] } })).datos, [])
    assert.deepEqual((await api('/pedidos/ver', { cuerpo: { ids: 'texto' } })).datos, [])
  })

  test('el cliente cancela mientras nadie lo ha aceptado', async () => {
    const { datos } = await pedir()
    assert.equal((await api(`/pedidos/${datos.id}/cancelar`, { cuerpo: {} })).estado, 200)
    assert.equal((await verPedido(datos.id)).estado, 'cancelado')
  })

  test('el cliente ya no cancela un pedido aceptado', async () => {
    const { datos } = await pedir()
    await cambiar(datos.id, 'aceptado', admin)
    const r = await api(`/pedidos/${datos.id}/cancelar`, { cuerpo: {} })
    assert.equal(r.estado, 400)
    assert.equal((await verPedido(datos.id)).estado, 'aceptado')
  })
})

describe('Cupones', () => {
  const crearCupon = (k) => api('/guardar/cupones', { cuerpo: { tipo: 'valor', valor: 1000, ...k }, token: admin })
  const validar = (codigo, extra = {}) =>
    api('/cupones/validar', { cuerpo: { codigo, comercioId: espiga.id, subtotal: 20000, ...extra } })

  test('porcentaje', async () => {
    await crearCupon({ codigo: 'PCT10', tipo: 'porcentaje', valor: 10 })
    const r = await validar('pct10')
    assert.equal(r.estado, 200)
    assert.equal(r.datos.codigo, 'PCT10')
    assert.equal(r.datos.descuento, 2000)
  })

  test('valor fijo nunca supera el subtotal', async () => {
    await crearCupon({ codigo: 'VAL50K', valor: 50000 })
    assert.equal((await validar('VAL50K', { subtotal: 8000 })).datos.descuento, 8000)
  })

  test('domicilio gratis descuenta la tarifa', async () => {
    await crearCupon({ codigo: 'DOMI0', tipo: 'domicilio', valor: 0 })
    assert.equal((await validar('DOMI0')).datos.descuento, TARIFA)
  })

  const invalidos = [
    ['inexistente', 'NOEXISTE', null, {}, /no existe/],
    ['inactivo', 'APAGADO', { activo: false }, {}, /no existe/],
    ['vencido', 'VIEJO', { hasta: diaCO(-2) }, {}, /venció/],
    ['aún no vigente', 'FUTURO', { desde: diaCO(2) }, {}, /todavía no/],
    ['por debajo del mínimo', 'MIN30', { minimo: 30000 }, {}, /desde/],
  ]
  for (const [nombre, codigo, k, extra, error] of invalidos) {
    test(`rechaza cupón ${nombre}`, async () => {
      if (k) await crearCupon({ codigo, ...k })
      const r = await validar(codigo, extra)
      assert.equal(r.estado, 400)
      assert.match(r.datos.error, error)
    })
  }

  test('cupón de un negocio no sirve en otro', async () => {
    await crearCupon({ codigo: 'SOLOFOGON', comercioId: fogon.id })
    assert.match((await validar('SOLOFOGON')).datos.error, /otro negocio/)
    assert.equal((await validar('SOLOFOGON', { comercioId: fogon.id })).estado, 200)
  })

  test('el pedido aplica el descuento y guarda quién lo asume', async () => {
    await crearCupon({ codigo: 'COMER2K', valor: 2000, asume: 'comercio' })
    const { datos } = await pedir({ items: { [pan.id]: 4 }, cupon: 'COMER2K' })
    const p = await pedidoAdmin(datos.id)
    assert.equal(p.descuento, 2000)
    assert.equal(p.total, pan.precio * 4 + TARIFA - 2000)
    assert.equal(p.cuponCodigo, 'COMER2K')
    assert.equal(p.cuponAsume, 'comercio')
  })

  test('pedido con cupón inválido no se crea', async () => {
    const r = await pedir({ cupon: 'NOEXISTE' })
    assert.equal(r.estado, 400)
  })

  test('un cliente no repite el cupón (usos por cliente)', async () => {
    await crearCupon({ codigo: 'UNAVEZ', usosPorCliente: 1 })
    const cliente = { nombre: 'Ana', telefono: celularNuevo() }
    assert.equal((await pedir({ cliente, cupon: 'UNAVEZ' })).estado, 201)
    assert.match((await validar('UNAVEZ', { telefono: cliente.telefono })).datos.error, /Ya usaste/)
    assert.equal((await validar('UNAVEZ', { telefono: celularNuevo() })).estado, 200)
  })

  test('si se cancela el pedido el cupón vuelve a servir', async () => {
    await crearCupon({ codigo: 'DEVUELTO', usosPorCliente: 1 })
    const cliente = { nombre: 'Ana', telefono: celularNuevo() }
    const { datos } = await pedir({ cliente, cupon: 'DEVUELTO' })
    await api(`/pedidos/${datos.id}/cancelar`, { cuerpo: {} })
    assert.equal((await validar('DEVUELTO', { telefono: cliente.telefono })).estado, 200)
  })

  test('cupón agotado (usos máximos)', async () => {
    await crearCupon({ codigo: 'SOLODOS', usosMax: 2 })
    await pedir({ cupon: 'SOLODOS' })
    await pedir({ cupon: 'SOLODOS' })
    assert.match((await validar('SOLODOS')).datos.error, /agotó/)
  })

  test('no permite códigos repetidos ni mal escritos', async () => {
    await crearCupon({ codigo: 'UNICO1' })
    assert.match((await crearCupon({ codigo: 'unico1' })).datos.error, /Ya existe/)
    assert.equal((await crearCupon({ codigo: 'con espacio' })).estado, 400)
    assert.equal((await crearCupon({ codigo: 'AB' })).estado, 400)
    assert.equal((await crearCupon({ codigo: 'BIEN1', tipo: 'regalo' })).estado, 400)
  })
})

describe('Flujo del pedido y permisos', () => {
  let neg, otro
  before(async () => {
    neg = await negocioNuevo('Negocio Flujo')
    otro = await negocioNuevo('Negocio Ajeno')
  })
  const pedidoDe = async (n = neg) => (await pedir({ comercioId: n.comercio.id, items: { [n.productoId]: 1 } })).datos.id

  test('el negocio aprobado recibe pedidos y solo ve los suyos', async () => {
    const id = await pedidoDe()
    const propios = (await api('/estado', { token: neg.token })).datos.pedidos.map((p) => p.id)
    const ajenos = (await api('/estado', { token: otro.token })).datos.pedidos.map((p) => p.id)
    assert.ok(propios.includes(id))
    assert.ok(!ajenos.includes(id))
    assert.ok(propios.length >= 1)
  })

  test('el negocio avanza: aceptado → preparando → listo', async () => {
    const id = await pedidoDe()
    for (const e of ['aceptado', 'preparando', 'listo']) assert.equal((await cambiar(id, e, neg.token)).estado, 200)
    const p = await verPedido(id)
    assert.equal(p.estado, 'listo')
    assert.deepEqual(p.historial.map((h) => h.estado), ['realizado', 'aceptado', 'preparando', 'listo'])
  })

  test('el negocio puede rechazar un pedido nuevo', async () => {
    const id = await pedidoDe()
    assert.equal((await cambiar(id, 'cancelado', neg.token)).estado, 200)
  })

  test('el negocio no se salta pasos ni lo entrega', async () => {
    const id = await pedidoDe()
    assert.equal((await cambiar(id, 'listo', neg.token)).estado, 403)
    assert.equal((await cambiar(id, 'entregado', neg.token)).estado, 403)
  })

  test('un negocio no toca pedidos de otro', async () => {
    const id = await pedidoDe()
    assert.equal((await cambiar(id, 'aceptado', otro.token)).estado, 403)
  })

  test('sin sesión no se cambia el estado', async () => {
    const id = await pedidoDe()
    assert.equal((await cambiar(id, 'aceptado')).estado, 403)
  })

  test('estado inválido o pedido inexistente', async () => {
    assert.equal((await cambiar(await pedidoDe(), 'volando', admin)).estado, 400)
    assert.equal((await cambiar('no-existe', 'aceptado', admin)).estado, 404)
  })

  test('sin domiciliario no se puede pasar a asignado', async () => {
    const id = await pedidoDe()
    const r = await cambiar(id, 'asignado', admin)
    assert.match(r.datos.error, /domiciliario/)
  })

  test('domiciliario: solo el admin lo asigna y al quedar listo pasa a asignado', async () => {
    const d = await api('/guardar/domiciliarios', { cuerpo: { nombre: 'Pedro', telefono: '3009998877' }, token: admin })
    const id = await pedidoDe()
    await cambiar(id, 'aceptado', neg.token)
    await cambiar(id, 'preparando', neg.token)
    const asignar = (token) => api(`/pedidos/${id}/domiciliario`, { cuerpo: { domiciliarioId: d.datos.id }, token })
    assert.equal((await asignar(neg.token)).estado, 403)
    assert.equal((await asignar(admin)).estado, 200)
    await cambiar(id, 'listo', neg.token)
    const p = await verPedido(id)
    assert.equal(p.estado, 'asignado')
    assert.deepEqual(p.domiciliario, { nombre: 'Pedro', telefono: '3009998877' })

    for (const e of ['recogido', 'en_camino', 'entregado']) assert.equal((await cambiar(id, e, admin)).estado, 200)
    assert.equal((await cambiar(id, 'cancelado', admin)).estado, 403, 'un pedido entregado queda cerrado')
    assert.equal((await asignar(admin)).estado, 400, 'ya no admite cambio de domiciliario')
  })

  test('asignar un domiciliario inexistente falla', async () => {
    const r = await api(`/pedidos/${await pedidoDe()}/domiciliario`, { cuerpo: { domiciliarioId: 'nadie' }, token: admin })
    assert.match(r.datos.error, /no encontrado/)
  })
})

describe('Paneles: guardar y eliminar', () => {
  let neg, otro
  before(async () => {
    neg = await negocioNuevo('Negocio Panel')
    otro = await negocioNuevo('Negocio Vecino')
  })
  const comercioDe = async (id) => (await api('/estado', { token: admin })).datos.comercios.find((c) => c.id === id)

  test('el negocio edita su perfil pero no su comisión ni su aprobación', async () => {
    const r = await api('/guardar/comercios', {
      cuerpo: { id: neg.comercio.id, descripcion: 'Nueva', tiempoMin: 10, comision: 0, activo: false, duenoId: 'otro' },
      token: neg.token,
    })
    assert.equal(r.estado, 200)
    const c = await comercioDe(neg.comercio.id)
    assert.equal(c.descripcion, 'Nueva')
    assert.equal(c.tiempoMin, 10)
    assert.equal(c.comision, 8)
    assert.equal(c.activo, true)
  })

  test('el negocio no edita otro negocio ni crea negocios', async () => {
    assert.equal((await api('/guardar/comercios', { cuerpo: { id: otro.comercio.id, nombre: 'Robado' }, token: neg.token })).estado, 403)
    assert.equal((await api('/guardar/comercios', { cuerpo: { nombre: 'Nuevo' }, token: neg.token })).estado, 403)
  })

  test('productos: solo en su negocio y sin moverlos a otro', async () => {
    assert.equal((await api('/guardar/productos', { cuerpo: { comercioId: otro.comercio.id, nombre: 'X', precio: 1 }, token: neg.token })).estado, 403)
    assert.equal((await api('/guardar/productos', { cuerpo: { id: otro.productoId, precio: 1 }, token: neg.token })).estado, 403)
    await api('/guardar/productos', { cuerpo: { id: neg.productoId, comercioId: otro.comercio.id, precio: 12000 }, token: neg.token })
    const p = (await api('/estado', { token: admin })).datos.productos.find((x) => x.id === neg.productoId)
    assert.equal(p.comercioId, neg.comercio.id)
    assert.equal(p.precio, 12000)
  })

  test('el negocio no maneja cupones, promociones, domiciliarios ni la configuración', async () => {
    for (const tabla of ['cupones', 'promociones', 'domiciliarios']) {
      assert.equal((await api(`/guardar/${tabla}`, { cuerpo: { codigo: 'MIO1', tipo: 'valor', titulo: 'x', nombre: 'x', telefono: '1' }, token: neg.token })).estado, 403)
    }
    assert.equal((await api('/config', { cuerpo: { tarifaDomicilio: 0 }, token: neg.token })).estado, 403)
  })

  test('sin sesión no se guarda nada; tabla desconocida da 404', async () => {
    assert.equal((await api('/guardar/productos', { cuerpo: { nombre: 'x' } })).estado, 401)
    assert.equal((await api('/guardar/usuarios', { cuerpo: { rol: 'admin' }, token: admin })).estado, 404)
    assert.equal((await api('/guardar/sesiones', { cuerpo: {}, token: neg.token })).estado, 404)
  })

  test('valida los datos', async () => {
    const g = (tabla, cuerpo) => api(`/guardar/${tabla}`, { cuerpo, token: admin })
    assert.equal((await g('productos', { comercioId: neg.comercio.id, nombre: 'X', precio: -5 })).estado, 400)
    assert.equal((await g('productos', { comercioId: neg.comercio.id, nombre: 'X', precio: 'mucho' })).estado, 400)
    assert.equal((await g('productos', { comercioId: neg.comercio.id, nombre: '' , precio: 100 })).estado, 400)
    assert.equal((await g('productos', { comercioId: 'no-existe', nombre: 'X', precio: 100 })).estado, 400)
    assert.equal((await g('comercios', { id: neg.comercio.id, comision: 150 })).estado, 400)
    assert.equal((await g('promociones', { titulo: 'X', color: 'fucsia' })).estado, 400)
    assert.equal((await g('promociones', { titulo: 'X', hasta: '31/12/2026' })).estado, 400)
    assert.equal((await g('productos', { id: 'no-existe', precio: 1 })).estado, 404)
  })

  test('el admin aprueba un negocio y aparece al público', async () => {
    await api('/auth/registro-comercio', { cuerpo: { email: 'aprobar@prueba.test', password: 'clave123', comercio: { nombre: 'Por Aprobar' } } })
    const c = (await api('/estado', { token: admin })).datos.comercios.find((x) => x.nombre === 'Por Aprobar')
    assert.equal(c.activo, false)
    await api('/guardar/comercios', { cuerpo: { id: c.id, activo: true }, token: admin })
    assert.ok((await api('/estado')).datos.comercios.some((x) => x.id === c.id))
  })

  test('eliminar: el negocio borra sus productos, no los ajenos ni promociones', async () => {
    const nuevo = await api('/guardar/productos', { cuerpo: { comercioId: neg.comercio.id, nombre: 'Borrable', precio: 100 }, token: neg.token })
    assert.equal((await api('/eliminar/productos', { cuerpo: { id: otro.productoId }, token: neg.token })).estado, 403)
    assert.equal((await api('/eliminar/productos', { cuerpo: { id: nuevo.datos.id }, token: neg.token })).estado, 200)
    assert.ok(!(await api('/estado')).datos.productos.some((p) => p.id === nuevo.datos.id))
    const promo = await api('/guardar/promociones', { cuerpo: { titulo: 'Promo X' }, token: admin })
    assert.equal((await api('/eliminar/promociones', { cuerpo: { id: promo.datos.id }, token: neg.token })).estado, 403)
    assert.equal((await api('/eliminar/comercios', { cuerpo: { id: neg.comercio.id }, token: admin })).estado, 403)
  })

  test('promociones vencidas no se muestran al público', async () => {
    await api('/guardar/promociones', { cuerpo: { titulo: 'Promo Vencida', hasta: diaCO(-2) }, token: admin })
    await api('/guardar/promociones', { cuerpo: { titulo: 'Promo Vigente', hasta: diaCO(5) }, token: admin })
    const titulos = (await api('/estado')).datos.promociones.map((p) => p.titulo)
    assert.ok(!titulos.includes('Promo Vencida'))
    assert.ok(titulos.includes('Promo Vigente'))
  })

  // Va al final: cambia la tarifa para todos los pedidos siguientes.
  test('el admin cambia la tarifa y los pedidos nuevos la usan', async () => {
    assert.equal((await api('/config', { cuerpo: { tarifaDomicilio: 5500 }, token: admin })).estado, 200)
    const { datos } = await pedir()
    assert.equal((await pedidoAdmin(datos.id)).domicilio, 5500)
    assert.equal((await api('/estado')).datos.config.tarifaDomicilio, 5500)
  })
})

describe('Restablecer clave', () => {
  test('el admin crea una clave temporal: la vieja y las sesiones dejan de servir', async () => {
    const email = `olvido${Date.now()}@prueba.test`
    const reg = await api('/auth/registro-comercio', { cuerpo: { email, password: 'vieja123', comercio: { nombre: 'Negocio Olvidadizo' } } })
    const tokenViejo = reg.datos.token
    const c = (await api('/estado', { token: admin })).datos.comercios.find((x) => x.nombre === 'Negocio Olvidadizo')

    const r = await api('/usuarios/restablecer', { cuerpo: { comercioId: c.id }, token: admin })
    assert.equal(r.estado, 200)
    assert.equal(r.datos.email, email)
    assert.match(r.datos.clave, /^[a-z2-9]{8}$/)

    assert.equal((await api('/auth/login', { cuerpo: { email, password: 'vieja123' } })).estado, 401)
    assert.equal((await api('/auth/login', { cuerpo: { email, password: r.datos.clave } })).estado, 200)
    assert.equal((await api('/estado', { token: tokenViejo })).datos.sesion, null)
  })

  test('solo el admin puede restablecer', async () => {
    const reg = await api('/auth/registro-comercio', { cuerpo: { email: `intruso${Date.now()}@prueba.test`, password: 'clave123', comercio: { nombre: 'Negocio Intruso' } } })
    const c = (await api('/estado', { token: admin })).datos.comercios.find((x) => x.nombre === 'Negocio Intruso')
    assert.equal((await api('/usuarios/restablecer', { cuerpo: { comercioId: c.id }, token: reg.datos.token })).estado, 403)
    assert.equal((await api('/usuarios/restablecer', { cuerpo: { comercioId: c.id } })).estado, 403)
  })

  test('negocio sin cuenta propia o inexistente', async () => {
    assert.match((await api('/usuarios/restablecer', { cuerpo: { comercioId: espiga.id }, token: admin })).datos.error, /no tiene una cuenta/)
    assert.equal((await api('/usuarios/restablecer', { cuerpo: { comercioId: 'nada' }, token: admin })).estado, 404)
  })
})

describe('Registro de errores', () => {
  test('existe la carpeta de registros', () => {
    assert.ok(existsSync(join(srv.datos, 'registros')))
  })
})
