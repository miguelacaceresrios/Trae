// Datos de VISTA PREVIA para diseñar sin base de datos.
// Solo se usan en desarrollo con ?demo en la URL (ej: http://localhost:5173/?demo#/).
// Nunca se incluyen en la versión publicada.

const comercios = [
  { id: 'c1', duenoId: null, nombre: 'Asadero El Fogón', categoria: 'Restaurantes', emoji: '🍗', descripcion: 'Pollo asado, carne asada y almuerzos.', telefono: '3000000001', direccion: 'Calle 28 # 14-20', abierto: true, activo: true, comision: 8, tiempoMin: 30, tiempoMax: 45, pedidoMinimo: 15000, nequi: '3000000001', daviplata: '' },
  { id: 'c2', duenoId: null, nombre: 'Panadería La Espiga', categoria: 'Panaderías', emoji: '🥖', descripcion: 'Pan fresco, pasteles y tortas por encargo.', telefono: '3000000002', direccion: 'Carrera 15 # 25-10', abierto: true, activo: true, comision: 8, tiempoMin: 15, tiempoMax: 25, pedidoMinimo: 0, nequi: '3000000002', daviplata: '3000000002' },
  { id: 'c3', duenoId: null, nombre: 'Comidas Rápidas La Esquina', categoria: 'Comidas rápidas', emoji: '🍔', descripcion: 'Hamburguesas, perros y salchipapas.', telefono: '3000000003', direccion: 'Calle 30 # 16-05', abierto: true, activo: true, comision: 8, tiempoMin: 25, tiempoMax: 35, pedidoMinimo: 10000, nequi: '3000000003', daviplata: '' },
  { id: 'c4', duenoId: null, nombre: 'Minimercado Don Pacho', categoria: 'Mercado', emoji: '🛒', descripcion: 'Víveres, aseo y bebidas.', telefono: '3000000004', direccion: 'Carrera 18 # 27-40', abierto: true, activo: true, comision: 6, tiempoMin: 20, tiempoMax: 30, pedidoMinimo: 20000, nequi: '', daviplata: '3000000004' },
  { id: 'c5', duenoId: null, nombre: 'Droguería Central', categoria: 'Droguerías', emoji: '💊', descripcion: 'Medicamentos de venta libre y cuidado personal.', telefono: '3000000005', direccion: 'Calle 26 # 15-12', abierto: false, activo: true, comision: 6, tiempoMin: 15, tiempoMax: 25, pedidoMinimo: 0, nequi: '', daviplata: '' },
  { id: 'c6', duenoId: null, nombre: 'Licorera La Bodega', categoria: 'Licores', emoji: '🍾', descripcion: 'Cerveza fría, licores y pasabocas. Solo mayores de edad.', telefono: '3000000006', direccion: 'Calle 24 # 17-30', abierto: true, activo: true, comision: 8, tiempoMin: 20, tiempoMax: 30, pedidoMinimo: 20000, nequi: '3000000006', daviplata: '' },
]

let i = 0
const p = (comercioId, nombre, precio, descripcion = '', precioAntes = null) => ({ id: 'p' + ++i, comercioId, nombre, precio, descripcion, precioAntes, activo: true })
const productos = [
  p('c1', 'Pollo asado entero', 38000, 'Con papa salada, arepa y ensalada.', 42000),
  p('c1', 'Medio pollo asado', 21000, 'Con papa salada y arepa.'),
  p('c1', 'Almuerzo ejecutivo', 15000, 'Sopa del día, seco y jugo natural.'),
  p('c1', 'Carne asada (porción)', 28000, 'Con yuca y guacamole.'),
  p('c1', 'Jugo natural en agua', 4000),
  p('c2', 'Pan francés x5', 5000),
  p('c2', 'Pan de queso x5', 6000, 'Recién horneado.', 7500),
  p('c2', 'Torta de chocolate (porción)', 6500),
  p('c2', 'Café con leche', 3000),
  p('c3', 'Hamburguesa sencilla', 14000, 'Carne, queso, lechuga y tomate.', 18000),
  p('c3', 'Hamburguesa doble', 20000, 'Doble carne, doble queso, tocineta.'),
  p('c3', 'Perro caliente', 10000),
  p('c3', 'Salchipapa grande', 16000),
  p('c3', 'Gaseosa 1.5 L', 6000),
  p('c4', 'Arroz 1 kg', 4500),
  p('c4', 'Aceite 1 L', 11000),
  p('c4', 'Huevos x30', 18000),
  p('c4', 'Leche 1 L', 4200),
  p('c5', 'Acetaminofén 500 mg x10', 3500),
  p('c5', 'Suero oral', 4000),
  p('c6', 'Cerveza six pack', 21000),
  p('c6', 'Aguardiente media', 32000),
  p('c6', 'Ron botella', 58000),
  p('c6', 'Hielo bolsa 2 kg', 4000),
  p('c6', 'Papas de paquete grandes', 6500),
]

const domiciliarios = [
  { id: 'd1', nombre: 'Julián Rojas', telefono: '3000000101', disponible: true, activo: true },
  { id: 'd2', nombre: 'Andrea Gómez', telefono: '3000000102', disponible: true, activo: true },
]

const hace = (min) => new Date(Date.now() - min * 60000).toISOString()

const pedidoBase = {
  comercioId: 'c3',
  cliente: { nombre: 'María Rodríguez', telefono: '3001234567' },
  direccion: 'Calle 22 # 12-40, barrio Centro',
  referencia: 'Casa de rejas verdes',
  pago: 'Efectivo contra entrega',
  notas: 'Sin cebolla, por favor',
  items: [
    { productoId: 'p10', nombre: 'Hamburguesa sencilla', precio: 14000, cantidad: 2 },
    { productoId: 'p14', nombre: 'Gaseosa 1.5 L', precio: 6000, cantidad: 1 },
  ],
  subtotal: 34000, domicilio: 4000, total: 38000, comisionPct: 8, comision: 2720, descuento: 0, cuponCodigo: null,
}

const pedidos = [
  {
    ...pedidoBase, id: 'demo1', codigo: 'TR-1024', estado: 'en_camino', domiciliarioId: 'd1', creado: hace(32),
    historial: ['realizado', 'aceptado', 'preparando', 'listo', 'asignado', 'recogido', 'en_camino'].map((estado, k) => ({ estado, at: hace(32 - k * 4) })),
  },
  {
    ...pedidoBase, id: 'demo2', codigo: 'TR-1025', comercioId: 'c1', estado: 'realizado', domiciliarioId: null, creado: hace(2),
    cliente: { nombre: 'Jorge Méndez', telefono: '3109876543' }, notas: '',
    items: [{ productoId: 'p1', nombre: 'Pollo asado entero', precio: 38000, cantidad: 1 }],
    subtotal: 38000, total: 42000, comision: 3040,
    historial: [{ estado: 'realizado', at: hace(2) }],
  },
  {
    ...pedidoBase, id: 'demo3', codigo: 'TR-1019', comercioId: 'c2', estado: 'entregado', domiciliarioId: 'd2', creado: hace(60 * 26),
    items: [{ productoId: 'p7', nombre: 'Pan de queso x5', precio: 6000, cantidad: 2 }], subtotal: 12000, total: 16000, comision: 960,
    historial: ['realizado', 'aceptado', 'preparando', 'listo', 'asignado', 'recogido', 'en_camino', 'entregado'].map((estado, k) => ({ estado, at: hace(60 * 26 - k * 5) })),
  },
]

const conComercio = (pd) => {
  const c = comercios.find((x) => x.id === pd.comercioId)
  const d = domiciliarios.find((x) => x.id === pd.domiciliarioId)
  return { ...pd, comercio: { nombre: c.nombre, emoji: c.emoji, telefono: c.telefono }, domiciliario: d ? { nombre: d.nombre, telefono: d.telefono } : null }
}

const promociones = [
  { id: 'pr0', comercioId: null, titulo: 'Tu primer pedido', descripcion: 'Usa el cupón BIENVENIDO y el domicilio va por nuestra cuenta.', etiqueta: 'Gratis', color: 'verde', activo: true, desde: null, hasta: null, orden: 0 },
  { id: 'pr1', comercioId: 'c3', titulo: 'Martes de hamburguesa', descripcion: 'La sencilla a precio especial todo el día.', etiqueta: '-22%', color: 'rojo', activo: true, desde: null, hasta: null, orden: 1 },
  { id: 'pr2', comercioId: 'c1', titulo: 'Pollo familiar', descripcion: 'Pollo entero con papa, arepa y ensalada.', etiqueta: '$38.000', color: 'amarillo', activo: true, desde: null, hasta: null, orden: 2 },
  { id: 'pr3', comercioId: 'c2', titulo: 'Pan de queso calientico', descripcion: 'Recién salido del horno, de 4 a 6 p. m.', etiqueta: '-20%', color: 'morado', activo: true, desde: null, hasta: null, orden: 3 },
]

const cupones = [
  { id: 'k1', codigo: 'BIENVENIDO', descripcion: 'Domicilio gratis en tu primer pedido', tipo: 'domicilio', valor: 0, comercioId: null, minimo: 15000, usosMax: null, usosPorCliente: 1, asume: 'trae', publico: true, activo: true, desde: null, hasta: null },
  { id: 'k2', codigo: 'TRAE10', descripcion: '10% de descuento en productos', tipo: 'porcentaje', valor: 10, comercioId: null, minimo: 30000, usosMax: null, usosPorCliente: 2, asume: 'trae', publico: true, activo: true, desde: null, hasta: '2026-12-31' },
  { id: 'k3', codigo: 'ESQUINA5', descripcion: '$5.000 menos en Comidas Rápidas La Esquina', tipo: 'valor', valor: 5000, comercioId: 'c3', minimo: 25000, usosMax: 100, usosPorCliente: 1, asume: 'comercio', publico: true, activo: true, desde: null, hasta: null },
  { id: 'k4', codigo: 'VOLANTE2026', descripcion: 'Cupón de los volantes impresos', tipo: 'valor', valor: 3000, comercioId: null, minimo: 20000, usosMax: 200, usosPorCliente: 1, asume: 'trae', publico: false, activo: true, desde: null, hasta: null },
]

export const demoEstado = {
  listo: true,
  error: null,
  sesion: { user: { id: 'demo-admin' } },
  perfil: { rol: 'admin', nombre: 'Admin demo' },
  config: { tarifaDomicilio: 4000, whatsappTrae: '3000000000', ciudad: 'tu ciudad' },
  comercios,
  productos,
  domiciliarios,
  promociones,
  cupones,
  pedidos,
}

export const demoPedidosCliente = (ids) => {
  const lista = ids.length ? pedidos.filter((x) => ids.includes(x.id)) : pedidos
  return (lista.length ? lista : pedidos.slice(0, 1)).map(conComercio)
}
