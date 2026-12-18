// Pruebas de punta a punta en un navegador real (Edge por defecto).
//   npm run test:e2e
// Compila la web, levanta un servidor aislado y recorre la app como lo haría
// un cliente, un negocio y el administrador. Otro navegador: TRAE_NAVEGADOR=chrome
import { after, afterEach, before, beforeEach, describe, test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'
import { ADMIN, celularNuevo, levantarServidor } from '../ayuda.js'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
const RAIZ_WEB = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

const ESPERA = 10000
const ESCRITORIO = { width: 1280, height: 860 }
const CELULAR = { width: 390, height: 844 }

let srv, api, admin, navegador
let espiga, fogon, pan, jugo

before(async () => {
  srv = await levantarServidor()
  api = srv.api
  admin = (await api('/auth/login', { cuerpo: ADMIN })).datos.token
  const { datos } = await api('/estado')
  espiga = datos.comercios.find((c) => c.nombre === 'Panadería La Espiga')
  fogon = datos.comercios.find((c) => c.nombre === 'Asadero El Fogón')
  pan = datos.productos.find((p) => p.nombre === 'Pan francés x5')
  jugo = datos.productos.find((p) => p.nombre === 'Jugo natural en agua')
  navegador = await chromium.launch({ channel: process.env.TRAE_NAVEGADOR || 'msedge' })
})
after(async () => {
  await navegador?.close()
  await srv?.apagar()
})

// Cada prueba usa un navegador "limpio" (sin carrito, sesión ni datos guardados).
let contexto, errores
beforeEach(() => (errores = []))
afterEach(async () => {
  await contexto?.close()
  contexto = null
  assert.deepEqual(errores, [], 'la página lanzó errores de JavaScript')
})

async function abrir(ruta = '/', { movil = false, gps = null } = {}) {
  contexto = await navegador.newContext({
    viewport: movil ? CELULAR : ESCRITORIO, locale: 'es-CO', isMobile: movil, hasTouch: movil,
    ...(gps && { geolocation: gps, permissions: ['geolocation'] }),
  })
  // Sin internet: lo externo (Google Fonts) se bloquea para que la carga no dependa de la red.
  await contexto.route((url) => !url.href.startsWith(srv.base), (ruta) => ruta.abort())
  const page = await contexto.newPage()
  page.setDefaultTimeout(ESPERA)
  page.on('pageerror', (e) => errores.push(e.message))
  await page.goto(`${srv.base}/#${ruta}`)
  return page
}
const ver = (locator, timeout = ESPERA) => locator.first().waitFor({ state: 'visible', timeout })
const pedidoAdmin = async (id) => (await api('/estado', { token: admin })).datos.pedidos.find((p) => p.id === id)
const idDeUrl = (page) => page.url().match(/#\/pedido\/([\w-]+)/)?.[1]

// Llena el formulario del carrito (sin enviarlo).
async function llenarDatos(page, { telefono = celularNuevo(), acepta = true } = {}) {
  await page.fill('#dir', 'Calle 22 # 12-40, barrio Centro')
  await page.fill('#nombre', 'Cliente Navegador')
  await page.fill('#tel', telefono)
  if (acepta) await page.getByRole('checkbox').check()
}

// Negocio registrado y aprobado, con un producto. Devuelve sus datos.
async function negocioNuevo(nombre) {
  const email = `e2e${Math.random().toString(36).slice(2)}@prueba.test`
  const password = 'clave123'
  const { datos } = await api('/auth/registro-comercio', { cuerpo: { email, password, nombre: 'Dueño', comercio: { nombre } } })
  const est = (await api('/estado', { token: datos.token })).datos
  const comercio = est.comercios.find((c) => c.duenoId === est.sesion.user.id)
  await api('/guardar/comercios', { cuerpo: { id: comercio.id, activo: true }, token: admin })
  const prod = await api('/guardar/productos', { cuerpo: { comercioId: comercio.id, nombre: 'Combo de prueba', precio: 12000 }, token: datos.token })
  return { email, password, token: datos.token, comercio, productoId: prod.datos.id }
}
const pedidoPorApi = async (neg) =>
  (await api('/pedidos', {
    cuerpo: {
      acepta: true, comercioId: neg.comercio.id, items: { [neg.productoId]: 1 },
      cliente: { nombre: 'Cliente API', telefono: celularNuevo() }, direccion: 'Calle 5',
    },
  })).datos.id

async function entrar(page, email, password) {
  await page.fill('#email', email)
  await page.fill('#password', password)
  await page.getByRole('button', { name: 'Entrar', exact: true }).click()
}

// ---------------------------------------------------------------------------

describe('Tienda', () => {
  test('el inicio carga con los negocios', async () => {
    const page = await abrir('/')
    await ver(page.getByRole('heading', { name: '¿Qué necesitas hoy?' }))
    await ver(page.getByText('Panadería La Espiga'))
    await ver(page.getByText('Asadero El Fogón'))
  })

  test('el buscador filtra negocios', async () => {
    const page = await abrir('/')
    await page.getByLabel('Buscar negocios o productos').fill('droguer')
    await ver(page.getByText('Droguería Central'))
    await page.getByText('Panadería La Espiga').first().waitFor({ state: 'hidden' })
  })

  test('se entra a un negocio desde el inicio', async () => {
    const page = await abrir('/')
    await page.getByText('Panadería La Espiga').first().click()
    await page.waitForURL(new RegExp(`#/c/${espiga.id}`))
    await ver(page.getByRole('heading', { name: 'Panadería La Espiga' }))
    await ver(page.getByRole('button', { name: `Agregar ${pan.nombre}` }))
  })

  test('una ruta inexistente muestra la página de "no encontrada"', async () => {
    const page = await abrir('/no-existe')
    await ver(page.getByText('Página no encontrada'))
  })

  test('el carrito vacío invita a comprar', async () => {
    const page = await abrir('/carrito')
    await ver(page.getByText('Tu bolsa está vacía'))
  })

  test('la política de privacidad abre', async () => {
    const page = await abrir('/privacidad')
    await ver(page.getByRole('heading').filter({ hasText: /privacidad|datos/i }))
  })
})

describe('Pedido del cliente', () => {
  test('pide de punta a punta y lo ve en "Mis pedidos"', async () => {
    const page = await abrir(`/c/${espiga.id}`)
    await page.getByRole('button', { name: `Agregar ${pan.nombre}` }).first().click()
    await page.goto(`${srv.base}/#/carrito`)
    await ver(page.getByRole('heading', { name: 'Finalizar pedido' }))
    await llenarDatos(page)
    await page.getByRole('button', { name: 'Hacer pedido' }).click()

    await page.waitForURL(/#\/pedido\//)
    await ver(page.getByRole('heading', { name: 'Esperando confirmación' }))
    const p = await pedidoAdmin(idDeUrl(page))
    assert.equal(p.subtotal, pan.precio)
    assert.equal(p.cliente.nombre, 'Cliente Navegador')
    assert.equal(p.pago, 'Efectivo contra entrega')

    await page.goto(`${srv.base}/#/mis-pedidos`)
    await ver(page.getByRole('heading', { name: 'Mis pedidos' }))
    await ver(page.getByText('En curso'))
    await ver(page.locator('main').getByText('Panadería La Espiga'))
  })

  test('comparte el pin del GPS y el admin lo abre en el mapa', async () => {
    const page = await abrir(`/c/${espiga.id}`, { gps: { latitude: 4.60971, longitude: -74.08175, accuracy: 12 } })
    await page.getByRole('button', { name: `Agregar ${pan.nombre}` }).first().click()
    await page.goto(`${srv.base}/#/carrito`)
    await llenarDatos(page)
    await page.getByRole('button', { name: 'Usar mi ubicación actual' }).click()
    await ver(page.getByText('Ubicación lista'))
    await page.getByRole('button', { name: 'Hacer pedido' }).click()
    await page.waitForURL(/#\/pedido\//)
    await ver(page.getByText('Compartiste tu ubicación'))
    const p = await pedidoAdmin(idDeUrl(page))
    assert.deepEqual(p.ubicacion, { lat: 4.60971, lng: -74.08175 })
  })

  test('recuerda los datos del cliente para el siguiente pedido', async () => {
    const page = await abrir(`/c/${espiga.id}`)
    await page.getByRole('button', { name: `Agregar ${pan.nombre}` }).first().click()
    await page.goto(`${srv.base}/#/carrito`)
    const tel = celularNuevo()
    await llenarDatos(page, { telefono: tel })
    await page.getByRole('button', { name: 'Hacer pedido' }).click()
    await page.waitForURL(/#\/pedido\//)

    await page.goto(`${srv.base}/#/c/${espiga.id}`)
    await page.getByRole('button', { name: `Agregar ${pan.nombre}` }).first().click()
    await page.goto(`${srv.base}/#/carrito`)
    assert.equal(await page.inputValue('#tel'), tel)
    assert.equal(await page.inputValue('#nombre'), 'Cliente Navegador')
  })

  test('avisa si el celular no es válido', async () => {
    const page = await abrir(`/c/${espiga.id}`)
    await page.getByRole('button', { name: `Agregar ${pan.nombre}` }).first().click()
    await page.goto(`${srv.base}/#/carrito`)
    await llenarDatos(page, { telefono: '12345' })
    await page.getByRole('button', { name: 'Hacer pedido' }).click()
    await ver(page.getByText('Revisa tu celular: 10 dígitos y empieza por 3.'))
    assert.match(page.url(), /#\/carrito/)
  })

  test('exige aceptar la política de datos', async () => {
    const page = await abrir(`/c/${espiga.id}`)
    await page.getByRole('button', { name: `Agregar ${pan.nombre}` }).first().click()
    await page.goto(`${srv.base}/#/carrito`)
    await llenarDatos(page, { acepta: false })
    await page.getByRole('button', { name: 'Hacer pedido' }).click()
    await ver(page.getByText('Debes aceptar la política de tratamiento de datos.'))
  })

  test('bloquea el pedido si no llega al mínimo del negocio', async () => {
    const page = await abrir(`/c/${fogon.id}`)
    await page.getByRole('button', { name: `Agregar ${jugo.nombre}` }).first().click()
    await page.goto(`${srv.base}/#/carrito`)
    await ver(page.getByText(/Te faltan .* para el pedido mínimo/))
    assert.equal(await page.getByRole('button', { name: 'Hacer pedido' }).isDisabled(), true)
  })

  test('aplica un cupón y el servidor respeta el descuento', async () => {
    await api('/guardar/cupones', { cuerpo: { codigo: 'NAVEGA10', tipo: 'porcentaje', valor: 10, publico: true }, token: admin })
    const page = await abrir(`/c/${espiga.id}`)
    await page.getByRole('button', { name: `Agregar ${pan.nombre}` }).first().click()
    await page.goto(`${srv.base}/#/carrito`)
    await page.getByLabel('Código de cupón').fill('navega10')
    await page.getByRole('button', { name: 'Aplicar' }).click()
    await ver(page.getByText(/Ahorras/))
    await llenarDatos(page)
    await page.getByRole('button', { name: 'Hacer pedido' }).click()
    await page.waitForURL(/#\/pedido\//)
    const p = await pedidoAdmin(idDeUrl(page))
    assert.equal(p.cuponCodigo, 'NAVEGA10')
    assert.equal(p.descuento, Math.round(pan.precio * 0.1))
  })

  test('un cupón inválido muestra el motivo', async () => {
    const page = await abrir(`/c/${espiga.id}`)
    await page.getByRole('button', { name: `Agregar ${pan.nombre}` }).first().click()
    await page.goto(`${srv.base}/#/carrito`)
    await page.getByLabel('Código de cupón').fill('NOEXISTE')
    await page.getByRole('button', { name: 'Aplicar' }).click()
    await ver(page.getByText('Este cupón no existe o ya no está activo'))
  })

  test('el cliente cancela su pedido mientras no lo acepten', async () => {
    const page = await abrir(`/c/${espiga.id}`)
    await page.getByRole('button', { name: `Agregar ${pan.nombre}` }).first().click()
    await page.goto(`${srv.base}/#/carrito`)
    await llenarDatos(page)
    await page.getByRole('button', { name: 'Hacer pedido' }).click()
    await page.waitForURL(/#\/pedido\//)
    const id = idDeUrl(page)
    await page.getByRole('button', { name: 'Cancelar pedido' }).click()
    await page.getByRole('button', { name: 'Sí, cancelar' }).click()
    await ver(page.getByRole('heading', { name: 'Pedido cancelado' }))
    assert.equal((await pedidoAdmin(id)).estado, 'cancelado')
  })

  test('en celular se pide con la barra inferior', async () => {
    const page = await abrir(`/c/${espiga.id}`, { movil: true })
    await page.getByRole('button', { name: `Agregar ${pan.nombre}` }).first().click()
    await page.goto(`${srv.base}/#/carrito`)
    await llenarDatos(page)
    const boton = page.getByRole('button', { name: /Hacer pedido/ })
    assert.equal(await boton.count(), 1, 'en celular solo debe verse el botón de la barra inferior')
    await boton.click()
    await page.waitForURL(/#\/pedido\//)
    await ver(page.getByRole('heading', { name: 'Esperando confirmación' }))
  })
})

describe('Panel del negocio', () => {
  test('contraseña incorrecta muestra el error', async () => {
    const page = await abrir('/comercio')
    await entrar(page, ADMIN.email, 'equivocada')
    await ver(page.getByText('Correo o contraseña incorrectos.'))
  })

  test('registrar un negocio lo deja pendiente de aprobación', async () => {
    const page = await abrir('/comercio')
    await page.getByRole('button', { name: 'Regístralo aquí' }).click()
    await page.getByPlaceholder('Nombre del negocio').fill('Fritanga Navegador')
    await page.getByPlaceholder('Categoría (elige o escribe)').fill('Restaurante')
    await page.getByPlaceholder('Dirección del negocio').fill('Calle 10')
    await page.getByPlaceholder('WhatsApp del negocio').fill('3005556677')
    await page.getByPlaceholder('Tu nombre').fill('Doña Prueba')
    await page.getByPlaceholder('Correo').fill('fritanga@prueba.test')
    await page.getByPlaceholder('Contraseña (mínimo 6 caracteres)').fill('clave123')
    await page.getByRole('button', { name: 'Registrar negocio' }).click()
    await ver(page.getByText('pendiente de aprobación'))
    const c = (await api('/estado', { token: admin })).datos.comercios.find((x) => x.nombre === 'Fritanga Navegador')
    assert.equal(c.activo, false)
  })

  test('el negocio atiende un pedido y el cliente lo ve avanzar', async () => {
    const neg = await negocioNuevo('Negocio Navegador')
    const id = await pedidoPorApi(neg)
    const { codigo } = await pedidoAdmin(id)

    const panel = await abrir('/comercio')
    await entrar(panel, neg.email, neg.password)
    const tarjeta = panel.locator('article', { hasText: codigo })
    await ver(tarjeta)
    await tarjeta.getByRole('button', { name: 'Aceptar' }).click()
    await tarjeta.getByRole('button', { name: /Empezar a preparar/ }).click()
    await tarjeta.getByRole('button', { name: /Marcar listo/ }).click()
    await ver(tarjeta.getByText('TRÁE está asignando domiciliario'))
    assert.equal((await pedidoAdmin(id)).estado, 'listo')

    const cliente = await contexto.newPage()
    cliente.on('pageerror', (e) => errores.push(e.message))
    await cliente.goto(`${srv.base}/#/pedido/${id}`)
    await ver(cliente.getByRole('heading', { name: 'Pedido listo' }))
  })

  test('el negocio rechaza un pedido', async () => {
    const neg = await negocioNuevo('Negocio Rechazo')
    const id = await pedidoPorApi(neg)
    const { codigo } = await pedidoAdmin(id)
    const page = await abrir('/comercio')
    await entrar(page, neg.email, neg.password)
    const tarjeta = page.locator('article', { hasText: codigo })
    await tarjeta.getByRole('button', { name: 'Rechazar' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Rechazar' }).or(page.locator('button.bg-red-600', { hasText: 'Rechazar' })).first().click()
    await tarjeta.waitFor({ state: 'detached' }).catch(() => {})
    assert.equal((await pedidoAdmin(id)).estado, 'cancelado')
  })

  test('el negocio agrega un producto y aparece en la tienda', async () => {
    const neg = await negocioNuevo('Negocio Catálogo')
    const page = await abrir('/comercio')
    await entrar(page, neg.email, neg.password)
    await page.getByRole('button', { name: /Productos/ }).filter({ visible: true }).first().click()
    await page.getByPlaceholder('Nombre (ej: Hamburguesa doble)').fill('Empanada de carne')
    await page.getByPlaceholder('Precio').fill('2500')
    await page.getByRole('button', { name: 'Agregar', exact: true }).click()
    await ver(page.getByText('Empanada de carne'))

    const tienda = await contexto.newPage()
    await tienda.goto(`${srv.base}/#/c/${neg.comercio.id}`)
    await ver(tienda.getByRole('button', { name: 'Agregar Empanada de carne' }))
  })

  test('el negocio sube la foto de un producto y el cliente la ve', async () => {
    const neg = await negocioNuevo('Negocio Fotos')
    const page = await abrir('/comercio')
    await entrar(page, neg.email, neg.password)
    await page.getByRole('button', { name: /Productos/ }).filter({ visible: true }).first().click()
    await page.getByLabel('Foto de Combo de prueba').setInputFiles(join(RAIZ_WEB, 'public', 'og.png'))
    await ver(page.getByText('Foto actualizada'))

    const tienda = await contexto.newPage()
    await tienda.goto(`${srv.base}/#/c/${neg.comercio.id}`)
    const foto = tienda.locator('img[src*="/api/fotos/"]')
    await ver(foto)
    assert.ok(await foto.first().evaluate((img) => img.complete && img.naturalWidth === 640))
  })
})

describe('Administración', () => {
  test('una cuenta de negocio no entra al panel de admin', async () => {
    const neg = await negocioNuevo('Negocio Curioso')
    const page = await abrir('/admin')
    await entrar(page, neg.email, neg.password)
    await ver(page.getByText('Esta cuenta no es de administrador'))
  })

  test('el admin asigna domiciliario y avanza el pedido', async () => {
    await api('/guardar/domiciliarios', { cuerpo: { nombre: 'Rosa Moto', telefono: '3011112233' }, token: admin })
    const neg = await negocioNuevo('Negocio Admin')
    const id = await pedidoPorApi(neg)
    for (const e of ['aceptado', 'preparando', 'listo']) await api(`/pedidos/${id}/estado`, { cuerpo: { estado: e }, token: neg.token })
    const { codigo } = await pedidoAdmin(id)

    const page = await abrir('/admin')
    await entrar(page, ADMIN.email, ADMIN.password)
    const tarjeta = page.locator('article', { hasText: codigo })
    await ver(tarjeta)
    await ver(tarjeta.getByRole('button', { name: 'Asigna un domiciliario' }))
    await tarjeta.getByLabel('Asignar domiciliario').selectOption({ label: 'Rosa Moto' })
    await ver(tarjeta.getByRole('button', { name: 'Marcar recogido' }))
    assert.equal((await pedidoAdmin(id)).estado, 'asignado')
    await tarjeta.getByRole('button', { name: 'Marcar recogido' }).click()
    await ver(tarjeta.getByRole('button', { name: 'Salió a entregar' }))
    assert.equal((await pedidoAdmin(id)).estado, 'recogido')

    const cliente = await contexto.newPage()
    await cliente.goto(`${srv.base}/#/pedido/${id}`)
    await ver(cliente.getByText('Rosa Moto'))
  })

  test('el admin aprueba un negocio y aparece en la tienda', async () => {
    await api('/auth/registro-comercio', { cuerpo: { email: 'porpasar@prueba.test', password: 'clave123', comercio: { nombre: 'Tienda Por Aprobar' } } })
    const page = await abrir('/admin')
    await entrar(page, ADMIN.email, ADMIN.password)
    await page.getByRole('button', { name: /Comercios/ }).filter({ visible: true }).first().click()
    const fila = page.locator('div', { hasText: 'Tienda Por Aprobar' }).filter({ has: page.getByRole('button', { name: 'Aprobar' }) }).last()
    await fila.getByRole('button', { name: 'Aprobar' }).click()
    const tienda = await contexto.newPage()
    await tienda.goto(`${srv.base}/#/`)
    await ver(tienda.getByText('Tienda Por Aprobar'))
  })

  test('el admin crea una clave nueva para un negocio', async () => {
    const neg = await negocioNuevo('Negocio Sin Clave')
    const page = await abrir('/admin')
    await entrar(page, ADMIN.email, ADMIN.password)
    await page.getByRole('button', { name: /Comercios/ }).filter({ visible: true }).first().click()
    const fila = page.locator('div.card', { hasText: 'Negocio Sin Clave' })
    await fila.getByRole('button', { name: 'Clave' }).click()
    await page.getByRole('button', { name: 'Crear clave' }).click()
    const titulo = page.getByText(/^Clave nueva: [a-z2-9]{8}$/)
    await ver(titulo)
    const clave = (await titulo.first().textContent()).split(': ')[1]
    await page.getByRole('button', { name: 'Cerrar' }).click()
    assert.equal((await api('/auth/login', { cuerpo: { email: neg.email, password: clave } })).estado, 200)
    assert.equal((await api('/auth/login', { cuerpo: { email: neg.email, password: neg.password } })).estado, 401)
  })
})
