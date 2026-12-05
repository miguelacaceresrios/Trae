// Pruebas de las funciones puras que usa la web (formatos, estados, celulares…).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ACTIVOS, FLUJO, beneficioCupon, celularBonito, descuentoPct, emojiProducto, enPromo, normalizarCelular,
  pagosDe, pesos, siguienteEstado, tiempoTexto, vigente, whatsapp,
} from '../src/lib/constants.js'
import { normalizarCelular as normalizarEnServidor } from './celular-servidor.js'

test('el flujo avanza en orden y termina en entregado', () => {
  assert.equal(siguienteEstado('realizado'), 'aceptado')
  assert.equal(siguienteEstado('en_camino'), 'entregado')
  assert.equal(siguienteEstado('entregado'), null)
  assert.equal(siguienteEstado('cancelado'), null)
  assert.ok(!ACTIVOS.includes('entregado'))
  assert.equal(FLUJO[0], 'realizado')
})

test('pesos colombianos sin decimales', () => {
  const limpio = (s) => s.replace(/\s/g, ' ')
  assert.equal(limpio(pesos(15000)), '$ 15.000')
  assert.equal(limpio(pesos(0)), '$ 0')
  assert.equal(limpio(pesos(undefined)), '$ 0')
  assert.equal(limpio(pesos(1234.6)), '$ 1.235')
})

test('celular: acepta 10 dígitos o +57, rechaza lo demás', () => {
  for (const f of [normalizarCelular, normalizarEnServidor]) {
    assert.equal(f('3001234567'), '3001234567')
    assert.equal(f('+57 300 123 4567'), '3001234567')
    assert.equal(f('573001234567'), '3001234567')
    assert.equal(f('300-123-4567'), '3001234567')
    assert.equal(f('6017654321'), null)
    assert.equal(f('30012345'), null)
    assert.equal(f(''), null)
    assert.equal(f(null), null)
  }
})

test('la web y el servidor validan el celular igual', () => {
  const casos = ['3001234567', '+573001234567', '57 3001234567', '2001234567', '30012345678', 'abc', '57300123456']
  for (const c of casos) assert.equal(normalizarCelular(c), normalizarEnServidor(c), c)
})

test('celular bonito', () => {
  assert.equal(celularBonito('3001234567'), '300 123 4567')
  assert.equal(celularBonito('123'), '123')
})

test('enlace de WhatsApp con indicativo 57', () => {
  assert.equal(whatsapp('300 123 4567', 'Hola TRÁE'), 'https://wa.me/573001234567?text=Hola%20TR%C3%81E')
  assert.equal(whatsapp('573001234567', 'x'), 'https://wa.me/573001234567?text=x')
})

test('promociones de producto', () => {
  assert.equal(enPromo({ precio: 8000, precioAntes: 10000 }), true)
  assert.equal(enPromo({ precio: 8000, precioAntes: 8000 }), false)
  assert.equal(enPromo({ precio: 8000, precioAntes: null }), false)
  assert.equal(descuentoPct({ precio: 7500, precioAntes: 10000 }), 25)
  assert.equal(descuentoPct({ precio: 7500 }), 0)
})

test('vigencia por fechas', () => {
  const dia = (n) => new Date(Date.now() + n * 864e5).toISOString().slice(0, 10)
  assert.equal(vigente({ activo: true }), true)
  assert.equal(Boolean(vigente({ activo: false })), false)
  assert.equal(vigente({ activo: true, hasta: dia(-3) }), false)
  assert.equal(vigente({ activo: true, desde: dia(3) }), false)
  assert.equal(vigente({ activo: true, desde: dia(-3), hasta: dia(3) }), true)
})

test('texto del beneficio de un cupón', () => {
  assert.equal(beneficioCupon({ tipo: 'porcentaje', valor: 10 }), '10% de descuento')
  assert.match(beneficioCupon({ tipo: 'valor', valor: 3000 }), /3\.000 de descuento$/)
  assert.equal(beneficioCupon({ tipo: 'domicilio' }), 'Domicilio gratis')
})

test('emoji según el producto', () => {
  assert.equal(emojiProducto('Pan de queso x5'), '🧀')
  assert.equal(emojiProducto('Hamburguesa doble'), '🍔')
  assert.equal(emojiProducto('Gaseosa 1.5 L'), '🥤')
  assert.equal(emojiProducto('Algo raro'), '🛍️')
  assert.equal(emojiProducto(null, '⭐'), '⭐')
})

test('medios de pago según el negocio', () => {
  assert.deepEqual(pagosDe({}).map((m) => m.id), ['efectivo'])
  assert.deepEqual(pagosDe({ nequi: '300', daviplata: '' }).map((m) => m.id), ['efectivo', 'nequi'])
  assert.deepEqual(pagosDe({ nequi: '1', daviplata: '2' }).map((m) => m.id), ['efectivo', 'nequi', 'daviplata'])
})

test('tiempo de entrega', () => {
  assert.equal(tiempoTexto({ tiempoMin: 20, tiempoMax: 30 }), '20–30 min')
  assert.equal(tiempoTexto({}), '')
  assert.equal(tiempoTexto(null), '')
})
