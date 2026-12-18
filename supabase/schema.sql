-- =============================================================
-- TRÁE — Base de datos (Supabase / Postgres)
-- Pegar completo en: Supabase > SQL Editor > New query > Run
-- Correr UNA sola vez en un proyecto nuevo.
-- =============================================================

create type estado_pedido as enum (
  'realizado', 'aceptado', 'preparando', 'listo', 'asignado',
  'recogido', 'en_camino', 'entregado', 'cancelado'
);
create type rol_usuario as enum ('cliente', 'comercio', 'domiciliario', 'admin');

-- ---------- Tablas ----------

create table perfiles (
  id uuid primary key references auth.users on delete cascade,
  nombre text not null default '',
  telefono text,
  rol rol_usuario not null default 'cliente',
  creado timestamptz not null default now()
);

create table config (
  id int primary key default 1 check (id = 1),
  tarifa_domicilio int not null default 4000 check (tarifa_domicilio >= 0),
  whatsapp_trae text not null default '',
  ciudad text not null default 'tu ciudad'
);
insert into config default values;

create table comercios (
  id uuid primary key default gen_random_uuid(),
  dueno_id uuid references perfiles(id) on delete set null,
  nombre text not null,
  categoria text not null default 'Otros',
  emoji text not null default '🏪',
  descripcion text,
  telefono text not null default '',
  direccion text not null default '',
  abierto boolean not null default true,
  activo boolean not null default false,          -- lo aprueba el admin
  comision numeric(5,2) not null default 8 check (comision between 0 and 100),
  creado timestamptz not null default now()
);

create table productos (
  id uuid primary key default gen_random_uuid(),
  comercio_id uuid not null references comercios on delete cascade,
  nombre text not null,
  descripcion text,
  precio int not null check (precio >= 0),
  precio_antes int check (precio_antes >= 0),     -- si es mayor que precio, el producto está en promoción
  activo boolean not null default true,
  creado timestamptz not null default now()
);

-- Banners de promoción (se negocian con cada negocio; los crea el admin).
create table promociones (
  id uuid primary key default gen_random_uuid(),
  comercio_id uuid references comercios on delete cascade,   -- null = promoción de TRÁE
  titulo text not null,
  descripcion text,
  etiqueta text,                                             -- "2x1", "-20%", "Gratis"…
  color text not null default 'verde' check (color in ('verde', 'amarillo', 'azul', 'rojo', 'morado')),
  activo boolean not null default true,
  desde date,
  hasta date,
  orden int not null default 0,
  creado timestamptz not null default now()
);

-- Cupones de descuento.
create table cupones (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique check (codigo = upper(codigo) and length(codigo) between 3 and 20),
  descripcion text,
  tipo text not null check (tipo in ('porcentaje', 'valor', 'domicilio')),
  valor int not null default 0 check (valor >= 0),           -- % o pesos según el tipo
  comercio_id uuid references comercios on delete cascade,   -- null = sirve en cualquier negocio
  minimo int not null default 0 check (minimo >= 0),         -- compra mínima en productos
  usos_max int check (usos_max > 0),                         -- null = ilimitado
  usos_por_cliente int not null default 1 check (usos_por_cliente > 0),
  asume text not null default 'trae' check (asume in ('trae', 'comercio')),  -- quién pone el descuento
  publico boolean not null default true,                     -- false = solo con el código (volantes, etc.)
  activo boolean not null default true,
  desde date,
  hasta date,
  creado timestamptz not null default now()
);

create table domiciliarios (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid references perfiles(id) on delete set null,
  nombre text not null,
  telefono text not null,
  disponible boolean not null default true,
  activo boolean not null default true
);

create sequence pedido_consecutivo start 1001;

create table pedidos (
  id uuid primary key default gen_random_uuid(),
  codigo text not null unique default ('TR-' || nextval('pedido_consecutivo')),
  comercio_id uuid not null references comercios,
  cliente_id uuid references perfiles(id) on delete set null,
  cliente_nombre text not null,
  cliente_telefono text not null,
  direccion text not null,
  referencia text,
  pago text not null,
  notas text,
  subtotal int not null default 0,
  domicilio int not null default 0,
  total int not null default 0,
  comision_pct numeric(5,2) not null default 0,
  comision int not null default 0,
  domiciliario_id uuid references domiciliarios on delete set null,
  cupon_id uuid references cupones on delete set null,
  cupon_codigo text,
  cupon_asume text,
  descuento int not null default 0,
  acepto_politica timestamptz,                    -- cuándo aceptó la política de datos (Ley 1581)
  estado estado_pedido not null default 'realizado',
  creado timestamptz not null default now()
);
create index pedidos_comercio_idx on pedidos (comercio_id, creado desc);
create index pedidos_estado_idx on pedidos (estado);

create table pedido_items (
  id bigint generated always as identity primary key,
  pedido_id uuid not null references pedidos on delete cascade,
  producto_id uuid references productos on delete set null,
  nombre text not null,
  precio int not null,
  cantidad int not null check (cantidad > 0)
);
create index pedido_items_pedido_idx on pedido_items (pedido_id);

create table pedido_historial (
  id bigint generated always as identity primary key,
  pedido_id uuid not null references pedidos on delete cascade,
  estado estado_pedido not null,
  at timestamptz not null default now()
);
create index pedido_historial_pedido_idx on pedido_historial (pedido_id);

-- ---------- Funciones de apoyo ----------

create function es_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from perfiles where id = auth.uid() and rol = 'admin')
$$;

create function es_dueno(p_comercio uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from comercios where id = p_comercio and dueno_id = auth.uid())
$$;

-- Al crear un usuario: crea su perfil y, si se registró como comercio,
-- su comercio (queda pendiente de aprobación). Nunca crea admins.
create function nuevo_usuario() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  c jsonb := m -> 'comercio';
  es_comercio boolean := (m ->> 'rol') = 'comercio' and c is not null;
begin
  insert into perfiles (id, nombre, telefono, rol)
  values (new.id, left(coalesce(m ->> 'nombre', ''), 120), left(m ->> 'telefono', 30),
          case when es_comercio then 'comercio'::rol_usuario else 'cliente'::rol_usuario end);

  if es_comercio then
    insert into comercios (dueno_id, nombre, categoria, descripcion, telefono, direccion, emoji, activo)
    values (new.id,
            left(coalesce(nullif(trim(c ->> 'nombre'), ''), 'Mi negocio'), 120),
            left(coalesce(nullif(trim(c ->> 'categoria'), ''), 'Otros'), 60),
            left(c ->> 'descripcion', 300),
            left(coalesce(c ->> 'telefono', ''), 30),
            left(coalesce(c ->> 'direccion', ''), 200),
            left(coalesce(nullif(c ->> 'emoji', ''), '🏪'), 8),
            false);
  end if;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function nuevo_usuario();

-- Un comercio no puede cambiarse su comisión, aprobarse ni cambiar de dueño.
create function proteger_comercio() returns trigger
language plpgsql set search_path = public as $$
begin
  if auth.uid() is not null and not es_admin() then
    new.comision := old.comision;
    new.activo := old.activo;
    new.dueno_id := old.dueno_id;
  end if;
  return new;
end $$;

create trigger comercios_proteger before update on comercios
  for each row execute function proteger_comercio();

-- Historial automático de cada cambio de estado.
create function registrar_estado() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' or new.estado is distinct from old.estado then
    insert into pedido_historial (pedido_id, estado) values (new.id, new.estado);
  end if;
  return new;
end $$;

create trigger pedidos_historial after insert or update of estado on pedidos
  for each row execute function registrar_estado();

-- ---------- Operaciones (RPC) ----------
-- Toda la lógica sensible vive aquí, no en el navegador.

-- Valida un cupón y calcula el descuento. Lo usa el checkout (vista previa)
-- y crear_pedido (cálculo definitivo, con el subtotal real del servidor).
create function validar_cupon(p_codigo text, p_comercio uuid, p_subtotal int, p_telefono text default null)
returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare
  k cupones;
  v_dom int;
  v_usos int;
  v_desc int;
begin
  select * into k from cupones where codigo = upper(trim(p_codigo));
  if k.id is null or not k.activo then raise exception 'Este cupón no existe o ya no está activo'; end if;
  if k.desde is not null and current_date < k.desde then raise exception 'Este cupón todavía no está vigente'; end if;
  if k.hasta is not null and current_date > k.hasta then raise exception 'Este cupón ya venció'; end if;
  if k.comercio_id is not null and k.comercio_id is distinct from p_comercio then
    raise exception 'Este cupón es de otro negocio';
  end if;
  if coalesce(p_subtotal, 0) < k.minimo then
    raise exception 'Este cupón aplica para compras desde $%', k.minimo;
  end if;
  if k.usos_max is not null then
    select count(*) into v_usos from pedidos where cupon_id = k.id and estado <> 'cancelado';
    if v_usos >= k.usos_max then raise exception 'Este cupón ya se agotó'; end if;
  end if;
  if coalesce(trim(p_telefono), '') <> '' then
    select count(*) into v_usos from pedidos
      where cupon_id = k.id and estado <> 'cancelado'
        and right(regexp_replace(cliente_telefono, '\D', '', 'g'), 10) = right(regexp_replace(p_telefono, '\D', '', 'g'), 10);
    if v_usos >= k.usos_por_cliente then raise exception 'Ya usaste este cupón'; end if;
  end if;

  select tarifa_domicilio into v_dom from config where id = 1;
  v_desc := case k.tipo
    when 'porcentaje' then round(p_subtotal * least(k.valor, 100) / 100.0)
    when 'valor' then least(k.valor, p_subtotal)
    else v_dom
  end;
  return jsonb_build_object('id', k.id, 'codigo', k.codigo, 'descuento', v_desc,
                            'descripcion', coalesce(k.descripcion, ''), 'asume', k.asume);
end $$;

-- Crear pedido (clientes sin registro incluidos). Calcula precios en el servidor.
create function crear_pedido(
  p_comercio uuid, p_items jsonb, p_nombre text, p_telefono text,
  p_direccion text, p_referencia text, p_pago text, p_notas text, p_cupon text default null,
  p_acepta boolean default false
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  c comercios;
  pr productos;
  it jsonb;
  v_cant int;
  v_sub int := 0;
  v_dom int;
  v_id uuid;
  v_cup jsonb;
  v_desc int := 0;
  v_tel text := regexp_replace(coalesce(p_telefono, ''), '\D', '', 'g');
  v_n int;
begin
  -- Consentimiento de datos (Ley 1581 de 2012)
  if not coalesce(p_acepta, false) then
    raise exception 'Debes aceptar la política de tratamiento de datos';
  end if;

  -- Celular colombiano: 10 dígitos empezando por 3 (se acepta con +57)
  if length(v_tel) = 12 and left(v_tel, 2) = '57' then v_tel := substr(v_tel, 3); end if;
  if v_tel !~ '^3[0-9]{9}$' then
    raise exception 'Revisa tu número de celular (10 dígitos, empieza por 3)';
  end if;

  -- Freno contra pedidos falsos: máximo 2 en curso y 5 por hora por celular
  select count(*) into v_n from pedidos
   where right(regexp_replace(cliente_telefono, '\D', '', 'g'), 10) = v_tel
     and estado not in ('entregado', 'cancelado');
  if v_n >= 2 then
    raise exception 'Ya tienes 2 pedidos en curso. Espera a que lleguen para pedir de nuevo';
  end if;
  select count(*) into v_n from pedidos
   where right(regexp_replace(cliente_telefono, '\D', '', 'g'), 10) = v_tel
     and creado > now() - interval '1 hour';
  if v_n >= 5 then
    raise exception 'Hiciste muchos pedidos en la última hora. Intenta más tarde';
  end if;

  select * into c from comercios where id = p_comercio;
  if c.id is null or not c.activo then raise exception 'Este negocio no está disponible'; end if;
  if not c.abierto then raise exception 'Este negocio está cerrado en este momento'; end if;
  if coalesce(trim(p_nombre), '') = '' or coalesce(trim(p_telefono), '') = '' or coalesce(trim(p_direccion), '') = '' then
    raise exception 'Faltan datos de entrega';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'El carrito está vacío';
  end if;

  select tarifa_domicilio into v_dom from config where id = 1;

  insert into pedidos (comercio_id, cliente_id, cliente_nombre, cliente_telefono, direccion, referencia,
                       pago, notas, domicilio, comision_pct, acepto_politica)
  values (c.id, auth.uid(), left(trim(p_nombre), 120), v_tel, left(trim(p_direccion), 200),
          left(nullif(trim(p_referencia), ''), 200), left(coalesce(p_pago, 'Efectivo'), 40),
          left(nullif(trim(p_notas), ''), 500), v_dom, c.comision, now())
  returning id into v_id;

  for it in select * from jsonb_array_elements(p_items) loop
    v_cant := (it ->> 'cantidad')::int;
    if v_cant is null or v_cant < 1 or v_cant > 99 then raise exception 'Cantidad inválida'; end if;
    select * into pr from productos
      where id = (it ->> 'producto_id')::uuid and comercio_id = c.id and activo;
    if pr.id is null then raise exception 'Un producto del carrito ya no está disponible'; end if;
    insert into pedido_items (pedido_id, producto_id, nombre, precio, cantidad)
      values (v_id, pr.id, pr.nombre, pr.precio, v_cant);
    v_sub := v_sub + pr.precio * v_cant;
  end loop;

  if nullif(trim(p_cupon), '') is not null then
    v_cup := validar_cupon(p_cupon, c.id, v_sub, v_tel);
    v_desc := (v_cup ->> 'descuento')::int;
    update pedidos
       set cupon_id = (v_cup ->> 'id')::uuid, cupon_codigo = v_cup ->> 'codigo', cupon_asume = v_cup ->> 'asume'
     where id = v_id;
  end if;

  update pedidos
     set subtotal = v_sub, descuento = v_desc, total = v_sub + v_dom - v_desc,
         comision = round(v_sub * c.comision / 100)
   where id = v_id;
  return v_id;
end $$;

-- Seguimiento público: quien tiene el id (uuid, no adivinable) puede ver su pedido.
create function ver_pedidos(p_ids uuid[]) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x order by (x ->> 'creado') desc), '[]'::jsonb) from (
    select jsonb_build_object(
      'id', p.id, 'codigo', p.codigo, 'comercioId', p.comercio_id,
      'comercio', jsonb_build_object('nombre', c.nombre, 'emoji', c.emoji, 'telefono', c.telefono),
      'cliente', jsonb_build_object('nombre', p.cliente_nombre, 'telefono', p.cliente_telefono),
      'direccion', p.direccion, 'referencia', p.referencia, 'pago', p.pago, 'notas', p.notas,
      'subtotal', p.subtotal, 'domicilio', p.domicilio, 'total', p.total,
      'descuento', p.descuento, 'cuponCodigo', p.cupon_codigo,
      'estado', p.estado, 'creado', p.creado,
      'domiciliario', case when d.id is null then null
                      else jsonb_build_object('nombre', d.nombre, 'telefono', d.telefono) end,
      'items', (select coalesce(jsonb_agg(jsonb_build_object(
                  'productoId', coalesce(i.producto_id::text, 'i' || i.id), 'nombre', i.nombre,
                  'precio', i.precio, 'cantidad', i.cantidad) order by i.id), '[]'::jsonb)
                from pedido_items i where i.pedido_id = p.id),
      'historial', (select coalesce(jsonb_agg(jsonb_build_object('estado', h.estado, 'at', h.at) order by h.id), '[]'::jsonb)
                    from pedido_historial h where h.pedido_id = p.id)
    ) as x
    from pedidos p
    join comercios c on c.id = p.comercio_id
    left join domiciliarios d on d.id = p.domiciliario_id
    where p.id = any (p_ids[1:50])
  ) s
$$;

-- El cliente puede cancelar solo mientras el comercio no lo haya aceptado.
create function cancelar_pedido_cliente(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update pedidos set estado = 'cancelado' where id = p_id and estado = 'realizado';
  if not found then raise exception 'Este pedido ya no se puede cancelar'; end if;
end $$;

-- Cambios de estado: el comercio solo sus pasos; el admin, cualquiera.
create function cambiar_estado(p_id uuid, p_estado estado_pedido) returns void
language plpgsql security definer set search_path = public as $$
declare
  p pedidos;
  ok boolean := false;
begin
  select * into p from pedidos where id = p_id for update;
  if p.id is null then raise exception 'Pedido no encontrado'; end if;

  if es_admin() then
    ok := p.estado not in ('entregado', 'cancelado');
  elsif es_dueno(p.comercio_id) then
    ok := (p.estado = 'realizado' and p_estado in ('aceptado', 'cancelado'))
       or (p.estado = 'aceptado' and p_estado = 'preparando')
       or (p.estado = 'preparando' and p_estado = 'listo');
  end if;
  if not ok then raise exception 'No tienes permiso para este cambio'; end if;
  if p_estado in ('asignado', 'recogido', 'en_camino', 'entregado') and p.domiciliario_id is null then
    raise exception 'Primero asigna un domiciliario';
  end if;

  update pedidos set estado = p_estado where id = p_id;
  if p_estado = 'listo' and p.domiciliario_id is not null then
    update pedidos set estado = 'asignado' where id = p_id;
  end if;
end $$;

create function asignar_domiciliario(p_id uuid, p_domiciliario uuid) returns void
language plpgsql security definer set search_path = public as $$
declare p pedidos;
begin
  if not es_admin() then raise exception 'Solo el administrador asigna domiciliarios'; end if;
  select * into p from pedidos where id = p_id for update;
  if p.id is null or p.estado in ('recogido', 'en_camino', 'entregado', 'cancelado') then
    raise exception 'Este pedido ya no admite cambio de domiciliario';
  end if;
  update pedidos set domiciliario_id = p_domiciliario where id = p_id;
  if p_domiciliario is not null and p.estado = 'listo' then
    update pedidos set estado = 'asignado' where id = p_id;
  end if;
end $$;

-- Funciones internas: no expuestas como RPC
revoke execute on function nuevo_usuario() from public, anon, authenticated;
revoke execute on function registrar_estado() from public, anon, authenticated;
revoke execute on function proteger_comercio() from public, anon, authenticated;

-- ---------- Seguridad por filas (RLS) ----------

alter table perfiles enable row level security;
alter table config enable row level security;
alter table comercios enable row level security;
alter table productos enable row level security;
alter table domiciliarios enable row level security;
alter table pedidos enable row level security;
alter table pedido_items enable row level security;
alter table pedido_historial enable row level security;
alter table promociones enable row level security;
alter table cupones enable row level security;

create policy "perfil: ver propio o admin" on perfiles for select using (id = auth.uid() or es_admin());

create policy "config: ver" on config for select using (true);
create policy "config: admin edita" on config for update using (es_admin());

create policy "comercios: ver" on comercios for select using (activo or dueno_id = auth.uid() or es_admin());
create policy "comercios: dueño o admin edita" on comercios for update using (dueno_id = auth.uid() or es_admin());
create policy "comercios: admin crea" on comercios for insert with check (es_admin());
create policy "comercios: admin borra" on comercios for delete using (es_admin());

create policy "productos: ver" on productos for select using (true);
create policy "productos: dueño o admin crea" on productos for insert with check (es_dueno(comercio_id) or es_admin());
create policy "productos: dueño o admin edita" on productos for update using (es_dueno(comercio_id) or es_admin());
create policy "productos: dueño o admin borra" on productos for delete using (es_dueno(comercio_id) or es_admin());

create policy "domiciliarios: ver (con sesión)" on domiciliarios for select using (auth.uid() is not null);
create policy "domiciliarios: admin crea" on domiciliarios for insert with check (es_admin());
create policy "domiciliarios: admin edita" on domiciliarios for update using (es_admin());
create policy "domiciliarios: admin borra" on domiciliarios for delete using (es_admin());

-- Pedidos: solo lectura directa; todo cambio pasa por las funciones RPC de arriba.
create policy "pedidos: ver" on pedidos for select
  using (es_admin() or es_dueno(comercio_id) or cliente_id = auth.uid());
create policy "items: ver" on pedido_items for select
  using (exists (select 1 from pedidos p where p.id = pedido_id));
create policy "historial: ver" on pedido_historial for select
  using (exists (select 1 from pedidos p where p.id = pedido_id));

-- Promociones: todos ven las vigentes; solo el admin las administra.
create policy "promociones: ver vigentes" on promociones for select
  using ((activo and (hasta is null or hasta >= current_date)) or es_admin());
create policy "promociones: admin crea" on promociones for insert with check (es_admin());
create policy "promociones: admin edita" on promociones for update using (es_admin());
create policy "promociones: admin borra" on promociones for delete using (es_admin());

-- Cupones: todos ven los públicos y activos (los privados solo se usan con el código).
create policy "cupones: ver públicos" on cupones for select using ((activo and publico) or es_admin());
create policy "cupones: admin crea" on cupones for insert with check (es_admin());
create policy "cupones: admin edita" on cupones for update using (es_admin());
create policy "cupones: admin borra" on cupones for delete using (es_admin());

-- ---------- Tiempo real ----------
alter publication supabase_realtime
  add table pedidos, pedido_historial, comercios, productos, domiciliarios, config, promociones, cupones;
