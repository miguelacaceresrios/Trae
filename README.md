# TRÁE 

Plataforma local de pedidos y domicilios: 

**clientes → comercios → domiciliarios**.

## Conectar Supabase (una sola vez)

1. **Base de datos:** en Supabase > SQL Editor > New query, pega todo [`supabase/schema.sql`](supabase/schema.sql) y dale **Run**. Si quieres datos de prueba, corre también [`supabase/seed.sql`](supabase/seed.sql).

2. **Correo de confirmación (recomendado al inicio):** en Authentication > Sign In / Providers > Email, desactiva **Confirm email**. Así los comercios entran apenas se registran. El correo gratis de Supabase tiene un límite muy bajo de envíos por hora.

3. **Cuenta de administrador:** en Authentication > Users > **Add user**, crea tu usuario con correo y contraseña (marca *Auto Confirm*). Luego, en el SQL Editor:
   ```sql
   update perfiles set rol = 'admin'
   where id = (select id from auth.users where email = 'TU_CORREO');
   ```

4. **Claves en la web:** copia `.env.example` como `.env.local` y llénalo con la *Project URL* y la clave **publishable/anon** (Project Settings > API Keys). Nunca uses la *secret/service_role*.
<br> </br>

---

<h1> despliegalo  </h1>


```bash
npm install
npm run dev
```

**Vista previa sin base de datos:** abre `http://localhost:5173/?demo#/` (solo en desarrollo). Usa datos de ejemplo en memoria; en los paneles el botón "Simular pedido" sirve para probar la alerta de pedido nuevo.


| Pantalla | Ruta | Quién entra |
|---|---|---|
| Tienda (cliente) | `/#/` | cualquiera, sin registro |
| Panel del comercio | `/#/comercio` | dueños de negocio (se registran ahí; el admin los aprueba) |
| Administración | `/#/admin` | cuentas con rol `admin` |


---

## Cómo está armado

- **Vite + React + Tailwind CSS v4**: web responsive e instalable en el celular.
- **Supabase**: Postgres, login y tiempo real. Los paneles de comercio y admin se actualizan solos; el seguimiento del cliente se refresca cada pocos segundos.
- **Seguridad en la base de datos:** los precios, la comisión y los cambios de estado se calculan en funciones SQL (`crear_pedido`, `cambiar_estado`, `asignar_domiciliario`…). El navegador no puede alterar totales ni saltarse pasos. Cada tabla tiene RLS.
- **Hosting:** Cloudflare Pages o Netlify, gratis y con uso comercial permitido. Build: `npm run build`; salida: `dist`; variables: las mismas de `.env.local`.

```
src/
  lib/supabase.js    cliente de Supabase
  lib/db.js          carga, tiempo real y operaciones
  lib/constants.js   estados del pedido, formatos, WhatsApp
  lib/cart.jsx       carrito (un comercio por pedido)
  pages/cliente/     tienda, comercio, carrito, seguimiento, mis pedidos
  pages/comercio/    login, registro y panel del comercio
  pages/admin/       panel de administración
supabase/schema.sql  tablas, funciones y seguridad
supabase/seed.sql    datos de ejemplo (opcional)
```

---

# Reglas de negocio actuales (configurables)

- Pedido sin registro: nombre, celular y dirección. El cliente ve su historial en el mismo celular.
- Pago: efectivo, Nequi o Daviplata (manual, sin pasarela).
- Domicilio: tarifa fija que define el admin (por defecto $4.000).
- Comisión TRÁE: % por comercio (por defecto 8%), calculada sobre los productos.
- El admin asigna el domiciliario y le envía los datos por WhatsApp.

---

## pendientes 



## alta prioridad

<p> mid 

## bajo

1. Publicar en Cloudflare Pages con dominio propio.
2. Fotos de productos y comercios (Supabase Storage).
3. Panel propio del domiciliario: disponibilidad, aceptar entregas, ganancias.
4. Cuentas de cliente con historial y direcciones guardadas.
5. Reportes por fechas, promociones y pagos en línea.
