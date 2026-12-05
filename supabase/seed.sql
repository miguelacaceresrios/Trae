-- =============================================================
-- TRÁE — Datos de ejemplo (OPCIONAL)
-- Correr después de schema.sql para tener contenido de prueba.
-- Se pueden borrar luego desde el panel de administración o con:
--   delete from comercios where dueno_id is null; delete from domiciliarios;
-- =============================================================

insert into comercios (nombre, categoria, emoji, descripcion, telefono, direccion, abierto, activo, comision) values
  ('Asadero El Llanero', 'Restaurantes', '🍗', 'Pollo asado, carne a la llanera y almuerzos.', '3000000001', 'Calle 28 # 14-20', true, true, 8),
  ('Panadería La Espiga', 'Panaderías', '🥖', 'Pan fresco, pasteles y tortas por encargo.', '3000000002', 'Carrera 15 # 25-10', true, true, 8),
  ('Comidas Rápidas La Esquina', 'Comidas rápidas', '🍔', 'Hamburguesas, perros y salchipapas.', '3000000003', 'Calle 30 # 16-05', true, true, 8),
  ('Minimercado Don Pacho', 'Mercado', '🛒', 'Víveres, aseo y bebidas.', '3000000004', 'Carrera 18 # 27-40', true, true, 6),
  ('Droguería Central', 'Droguerías', '💊', 'Medicamentos de venta libre y cuidado personal.', '3000000005', 'Calle 26 # 15-12', false, true, 6);

insert into productos (comercio_id, nombre, precio, descripcion)
select c.id, v.nombre, v.precio, v.descripcion
from (values
  ('Asadero El Llanero', 'Pollo asado entero', 38000, 'Con papa salada, arepa y ensalada.'),
  ('Asadero El Llanero', 'Medio pollo asado', 21000, 'Con papa salada y arepa.'),
  ('Asadero El Llanero', 'Almuerzo ejecutivo', 15000, 'Sopa, seco, jugo.'),
  ('Asadero El Llanero', 'Carne a la llanera (porción)', 28000, 'Con yuca y guacamole.'),
  ('Panadería La Espiga', 'Pan francés x5', 5000, null),
  ('Panadería La Espiga', 'Pan de queso x5', 6000, null),
  ('Panadería La Espiga', 'Torta de chocolate (porción)', 6500, null),
  ('Panadería La Espiga', 'Café con leche', 3000, null),
  ('Comidas Rápidas La Esquina', 'Hamburguesa sencilla', 14000, 'Carne, queso, lechuga y tomate.'),
  ('Comidas Rápidas La Esquina', 'Hamburguesa doble', 20000, null),
  ('Comidas Rápidas La Esquina', 'Perro caliente', 10000, null),
  ('Comidas Rápidas La Esquina', 'Salchipapa grande', 16000, null),
  ('Comidas Rápidas La Esquina', 'Gaseosa 1.5 L', 6000, null),
  ('Minimercado Don Pacho', 'Arroz 1 kg', 4500, null),
  ('Minimercado Don Pacho', 'Aceite 1 L', 11000, null),
  ('Minimercado Don Pacho', 'Huevos x30', 18000, null),
  ('Minimercado Don Pacho', 'Leche 1 L', 4200, null),
  ('Droguería Central', 'Acetaminofén 500 mg x10', 3500, null),
  ('Droguería Central', 'Suero oral', 4000, null)
) as v(comercio, nombre, precio, descripcion)
join comercios c on c.nombre = v.comercio;

-- Productos en oferta (precio anterior tachado)
update productos set precio_antes = 42000 where nombre = 'Pollo asado entero';
update productos set precio_antes = 18000 where nombre = 'Hamburguesa sencilla';
update productos set precio_antes = 7500 where nombre = 'Pan de queso x5';

-- Banners de promoción
insert into promociones (comercio_id, titulo, descripcion, etiqueta, color, orden)
select c.id, v.titulo, v.descripcion, v.etiqueta, v.color, v.orden
from (values
  ('Comidas Rápidas La Esquina', 'Martes de hamburguesa', 'La sencilla a precio especial todo el día.', '-22%', 'rojo', 1),
  ('Asadero El Llanero', 'Pollo familiar', 'Pollo entero con papa, arepa y ensalada.', '$38.000', 'amarillo', 2),
  ('Panadería La Espiga', 'Pan de queso calientico', 'Recién salido del horno, de 4 a 6 p. m.', '-20%', 'morado', 3)
) as v(comercio, titulo, descripcion, etiqueta, color, orden)
join comercios c on c.nombre = v.comercio;

insert into promociones (titulo, descripcion, etiqueta, color, orden) values
  ('Tu primer pedido', 'Usa el cupón BIENVENIDO y el domicilio va por nuestra cuenta.', 'Gratis', 'verde', 0);

-- Cupones
insert into cupones (codigo, descripcion, tipo, valor, minimo, usos_por_cliente, asume) values
  ('BIENVENIDO', 'Domicilio gratis en tu primer pedido', 'domicilio', 0, 15000, 1, 'trae'),
  ('TRAE10', '10% de descuento en productos', 'porcentaje', 10, 30000, 2, 'trae');

insert into cupones (codigo, descripcion, tipo, valor, minimo, comercio_id, asume)
select 'ESQUINA5', '$5.000 menos en Comidas Rápidas La Esquina', 'valor', 5000, 25000, id, 'comercio'
from comercios where nombre = 'Comidas Rápidas La Esquina';

insert into domiciliarios (nombre, telefono, disponible) values
  ('Carlos Pérez', '3000000101', true),
  ('Andrea Gómez', '3000000102', true),
  ('Luis Rojas', '3000000103', false);
