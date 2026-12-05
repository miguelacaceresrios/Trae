import { Link } from 'react-router-dom'
import { ShieldCheck } from 'lucide-react'
import { useDB } from '../../lib/db'
import { Franja } from '../../components/ui'
import { BordeOnda } from '../../components/ilustraciones'

// ⚠️ PLANTILLA: completar con los datos reales y hacerla revisar por un abogado
// antes del lanzamiento (Ley 1581 de 2012 y Decreto 1377 de 2013).
const EMPRESA = {
  nombre: 'TRÁE',
  identificacion: '[NIT o cédula del responsable]',
  correo: '[correo de contacto]',
  actualizado: '23 de noviembre de 2026',
}

export default function Privacidad() {
  const db = useDB()
  const contacto = [db.config.whatsappTrae && `WhatsApp ${db.config.whatsappTrae}`, EMPRESA.correo].filter(Boolean).join(' o ')

  return (
    <div className="mx-auto max-w-2xl">
      <Franja className="overflow-hidden bg-trae-azul pb-12 pt-4 text-white">
        <ShieldCheck className="mb-2 size-8 text-trae-amarillo" />
        <h1 className="text-2xl font-black leading-tight">Política de tratamiento de datos y términos</h1>
        <p className="mt-1 text-sm text-white/75">Última actualización: {EMPRESA.actualizado}</p>
        <BordeOnda className="pointer-events-none absolute -bottom-12 left-1/2 w-screen -translate-x-1/2" />
      </Franja>

      <article className="card space-y-5 p-6 text-sm leading-relaxed [&_h2]:mb-1 [&_h2]:text-base [&_h2]:font-black [&_li]:ml-5 [&_li]:list-disc">
        <p>
          En {EMPRESA.nombre} cuidamos tus datos. Aquí te contamos, en palabras sencillas, qué datos pedimos, para qué y cuáles son tus
          derechos, conforme a la <b>Ley 1581 de 2012</b> y el <b>Decreto 1377 de 2013</b>.
        </p>

        <section>
          <h2>1. Quién es el responsable</h2>
          <p>{EMPRESA.nombre} ({EMPRESA.identificacion}), con operación en {db.config.ciudad}, Arauca. Contacto: {contacto}.</p>
        </section>

        <section>
          <h2>2. Qué datos pedimos</h2>
          <ul>
            <li>Nombre y número de celular.</li>
            <li>Dirección de entrega y punto de referencia.</li>
            <li>Lo que pides, cómo pagas y las notas que escribas.</li>
          </ul>
          <p className="mt-1">No pedimos datos sensibles ni datos de tarjetas.</p>
        </section>

        <section>
          <h2>3. Para qué los usamos</h2>
          <ul>
            <li>Entregar tu pedido: el negocio y el domiciliario ven tu nombre, celular y dirección.</li>
            <li>Comunicarnos contigo por WhatsApp o llamada sobre ese pedido.</li>
            <li>Aplicar cupones y evitar abusos (por ejemplo, pedidos falsos).</li>
            <li>Llevar las cuentas con los negocios y mejorar el servicio.</li>
          </ul>
          <p className="mt-1">No vendemos ni compartimos tus datos con terceros ajenos al pedido.</p>
        </section>

        <section>
          <h2>4. Tus derechos</h2>
          <p>Puedes conocer, actualizar, rectificar y pedir que borremos tus datos, y revocar esta autorización. Escríbenos por {contacto} y te respondemos dentro de los plazos de ley (10 días hábiles para consultas y 15 para reclamos).</p>
        </section>

        <section>
          <h2>5. Dónde se guardan</h2>
          <p>
            En servidores de nuestro proveedor tecnológico (Supabase), con acceso restringido. En tu celular guardamos tus datos de entrega,
            tus cupones y tus pedidos recientes para que no tengas que escribirlos otra vez; puedes borrarlos limpiando los datos del navegador.
          </p>
        </section>

        <section>
          <h2>6. Términos del servicio</h2>
          <ul>
            <li>{EMPRESA.nombre} conecta a clientes, negocios y domiciliarios de {db.config.ciudad}. Cada negocio es responsable de sus productos, precios y calidad.</li>
            <li>El valor del domicilio se informa antes de confirmar el pedido. Los pagos se hacen directamente al recibir el pedido o por transferencia.</li>
            <li>Puedes cancelar tu pedido mientras el negocio no lo haya confirmado.</li>
            <li>Los cupones tienen condiciones (compra mínima, vigencia y número de usos) y no son canjeables por dinero.</li>
            <li>Para evitar abusos, limitamos el número de pedidos en curso por celular.</li>
          </ul>
        </section>

        <p className="rounded-2xl bg-fondo p-3 text-xs text-suave">
          Al marcar la casilla de aceptación en el pedido, autorizas el tratamiento de tus datos según esta política. La fecha de tu
          aceptación queda registrada con el pedido.
        </p>
        <Link to="/" className="btn-verde">Volver a TRÁE</Link>
      </article>
    </div>
  )
}
