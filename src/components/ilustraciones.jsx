// Ilustraciones propias de TRÁE (SVG). Usan los colores de la marca y los
// motivos del logo: la flecha y las líneas de velocidad.
import { useEffect, useState } from 'react'
import { Bike, ChefHat, CircleCheck, House } from 'lucide-react'
import { etapaDe } from './ui'

const AZUL = '#1B2A7A'
const VERDE = '#1BA548'
const VERDE_OSC = '#13853A'
const AMARILLO = '#FED40E'

// Domiciliario en moto, con la caja de TRÁE y líneas de velocidad.
export function MotoTrae({ className = '', lineas = true, animada = false, style, tinta = AZUL }) {
  return (
    <svg viewBox="0 0 230 150" className={className} style={style} role="img" aria-label="Domiciliario de TRÁE en moto">
      {lineas && (
        <g stroke={VERDE} strokeWidth="7" strokeLinecap="round">
          <line x1="6" y1="70" x2="40" y2="70" className={animada ? 'animate-viento' : ''} />
          <line x1="16" y1="88" x2="46" y2="88" className={animada ? 'animate-viento [animation-delay:.2s]' : ''} />
          <line x1="2" y1="106" x2="34" y2="106" className={animada ? 'animate-viento [animation-delay:.4s]' : ''} />
        </g>
      )}
      <g className={animada ? 'animate-andar' : ''} style={{ transformOrigin: '130px 120px' }}>
        {/* Caja de domicilios */}
        <rect x="46" y="44" width="54" height="48" rx="9" fill={AMARILLO} stroke={tinta} strokeWidth="4" />
        <path d="M60 68 h26 M60 68 l8 -7 M60 68 l8 7" stroke={VERDE} strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        {/* Cuerpo de la moto */}
        <path d="M66 114 Q68 94 92 92 L138 92 Q148 92 152 102 L158 114 Z" fill={VERDE} stroke={tinta} strokeWidth="4" strokeLinejoin="round" />
        <path d="M150 112 L168 62 Q171 54 179 56 L183 58 L170 104 Q166 114 156 114 Z" fill={VERDE} stroke={tinta} strokeWidth="4" strokeLinejoin="round" />
        <path d="M160 112 L186 124" stroke={tinta} strokeWidth="6" strokeLinecap="round" />
        <path d="M174 56 L190 48" stroke={tinta} strokeWidth="6" strokeLinecap="round" />
        <circle cx="186" cy="74" r="5" fill={AMARILLO} stroke={tinta} strokeWidth="3" />
        {/* Domiciliario */}
        <path d="M118 90 L126 112 L150 112" stroke={tinta} strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <path d="M106 92 L116 58 Q120 46 132 50 L150 58 Q157 62 153 69 L144 73 L132 68 L124 92 Z" fill={tinta} />
        <path d="M134 60 L174 56" stroke={tinta} strokeWidth="9" strokeLinecap="round" />
        <circle cx="130" cy="36" r="17" fill={VERDE} stroke={tinta} strokeWidth="4" />
        <path d="M133 30 h14 a5 5 0 0 1 0 10 h-13 z" fill={tinta} />
        <path d="M118 28 q8 -10 20 -6" stroke="#fff" strokeOpacity=".55" strokeWidth="3" strokeLinecap="round" fill="none" />
        {/* Ruedas */}
        <circle cx="84" cy="124" r="20" fill={tinta} />
        <circle cx="84" cy="124" r="8" fill={tinta === AZUL ? '#fff' : AZUL} />
        <circle cx="186" cy="124" r="20" fill={tinta} />
        <circle cx="186" cy="124" r="8" fill={tinta === AZUL ? '#fff' : AZUL} />
      </g>
    </svg>
  )
}

// ---------- Paisaje ----------

const CAFE = '#9A6534'
const CAFE_OSC = '#6E4520'

// Animalito de perfil (mirando a la derecha). (x, y) = punto donde pisa.
function Animalito({ x, y, s = 1, pastando = false, voltear = false }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${voltear ? -s : s} ${s})`}>
      {[-20, -10, 8, 17].map((px) => <rect key={px} x={px} y="-7" width="5" height="9" rx="2" fill={CAFE_OSC} />)}
      <ellipse cx="0" cy="-16" rx="26" ry="15" fill={CAFE} />
      <path d="M-22 -22 q10 -10 30 -8" stroke="#fff" strokeOpacity=".18" strokeWidth="3" strokeLinecap="round" fill="none" />
      <g transform={pastando ? 'rotate(38 18 -20)' : undefined}>
        <rect x="15" y="-31" width="23" height="18" rx="7.5" fill={CAFE} />
        <circle cx="20" cy="-30" r="3.4" fill={CAFE_OSC} />
        <circle cx="29" cy="-25" r="1.8" fill="#2a1a0c" />
        <rect x="34" y="-23" width="3.4" height="5" rx="1.7" fill={CAFE_OSC} />
      </g>
    </g>
  )
}

// Ganado blanco, pequeño y lejano.
function Vaca({ x, y }) {
  return (
    <g fill="#fff">
      <rect x={x} y={y} width="9" height="4.5" rx="2" />
      <rect x={x + 8} y={y - 1.5} width="3.5" height="3" rx="1.2" />
      <rect x={x + 1} y={y + 4} width="1.4" height="2.4" /><rect x={x + 6.5} y={y + 4} width="1.4" height="2.4" />
    </g>
  )
}

// Borde inferior de la portada: campo abierto y plano (horizonte bajo con neblina),
// pradera con ganado, agua con reflejos y animalitos en la orilla.
// Se funde con el fondo de la página.
export function Paisaje({ className = '' }) {
  return (
    <svg viewBox="0 0 1200 140" preserveAspectRatio="xMidYMax slice" className={className} aria-hidden="true">
      <defs>
        <linearGradient id="paisaje-pradera" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#A9D46A" />
          <stop offset=".45" stopColor="#7CC157" />
          <stop offset="1" stopColor="#52AC47" />
        </linearGradient>
        <linearGradient id="paisaje-agua" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#BFE6F7" />
          <stop offset="1" stopColor="#86CBEB" />
        </linearGradient>
        <linearGradient id="paisaje-orilla" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3EAA4C" />
          <stop offset="1" stopColor={VERDE} />
        </linearGradient>
        <linearGradient id="paisaje-neblina" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#fff" stopOpacity=".55" />
        </linearGradient>
      </defs>

      {/* Neblina sobre el horizonte, como el calor de la tarde */}
      <rect x="0" y="60" width="1200" height="22" fill="url(#paisaje-neblina)" />

      {/* Pradera plana: el horizonte es una línea casi recta */}
      <path d="M0 81 C200 80 400 81.5 600 80.5 S1000 81.5 1200 80.6 V104 H0 Z" fill="url(#paisaje-pradera)" />
      {/* Monte lejano, muy bajo y difuso */}
      <path d="M0 81 C80 79.6 140 79.8 220 80.6 S420 79.4 520 80.4 S760 79.5 880 80.3 S1100 79.6 1200 80.4 V82.5 H0 Z" fill={VERDE_OSC} opacity=".35" />
      {/* Parches de pasto para dar textura */}
      <g fill="#4FA545" opacity=".35">
        <ellipse cx="160" cy="92" rx="90" ry="3" />
        <ellipse cx="560" cy="88" rx="120" ry="2.4" />
        <ellipse cx="940" cy="93" rx="110" ry="3.2" />
      </g>
      <g fill="#C7E38C" opacity=".45">
        <ellipse cx="380" cy="86" rx="70" ry="1.8" />
        <ellipse cx="760" cy="90" rx="80" ry="2" />
        <ellipse cx="1110" cy="86" rx="60" ry="1.6" />
      </g>
      <Vaca x={300} y={84} /><Vaca x={318} y={86} /><Vaca x={338} y={83} />
      <Vaca x={860} y={85} /><Vaca x={884} y={87} />

      {/* Estero */}
      <path d="M0 99 C120 95 260 103 400 99.5 S700 94 860 100 S1100 103 1200 98.5 V120 H0 Z" fill="url(#paisaje-agua)" />
      <g stroke="#fff" strokeWidth="1.6" strokeLinecap="round" opacity=".7">
        <path d="M90 107 h36" /><path d="M300 111 h22" /><path d="M620 105 h40" /><path d="M820 112 h26" /><path d="M1060 107 h38" />
      </g>
      <ellipse cx="510" cy="103" rx="62" ry="5.5" fill="#46A84C" />
      <ellipse cx="990" cy="108" rx="42" ry="4.5" fill="#46A84C" />
      <Animalito x={500} y={102} s={0.42} pastando />
      <Animalito x={1000} y={107} s={0.36} voltear />
      {/* Orilla */}
      <path d="M0 116 C150 111 300 118 450 114 S800 109 950 115 S1150 118 1200 113 V140 H0 Z" fill="url(#paisaje-orilla)" />
      <g stroke={VERDE_OSC} strokeWidth="2" strokeLinecap="round">
        <path d="M120 116 l-3 -7 M124 116 l1 -8 M128 116 l4 -6" />
        <path d="M410 115 l-3 -7 M414 115 l1 -8" />
        <path d="M860 113 l-2 -7 M864 113 l2 -8 M868 113 l4 -6" />
      </g>
      {/* Familia de animalitos */}
      <Animalito x={640} y={122} s={0.95} />
      <Animalito x={700} y={124} s={0.6} pastando />
      <Animalito x={742} y={125} s={0.52} />
      {/* Se funde con el fondo de la página */}
      <path d="M0 130 C200 126 400 134 600 130 S1000 126 1200 131 V140 H0 Z" fill="var(--color-fondo)" />
    </svg>
  )
}

// Mascota: animalito con la bolsita de TRÁE.
export function MascotaTrae({ className = '', animado = false }) {
  return (
    <svg viewBox="0 0 130 92" className={className} role="img" aria-label="Mascota de TRÁE">
      <ellipse cx="62" cy="84" rx="44" ry="6" fill={VERDE} opacity=".25" />
      <g className={animado ? 'animate-andar' : ''} style={{ transformOrigin: '62px 84px' }}>
        <Animalito x={58} y={80} s={1.75} />
        {/* Bolsita de TRÁE en el lomo */}
        <path d="M40 22 q8 -10 16 0" stroke={AZUL} strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <rect x="34" y="20" width="28" height="22" rx="6" fill={AMARILLO} stroke={AZUL} strokeWidth="3" />
        <path d="M41 31 h14 M41 31 l5 -4 M41 31 l5 4" stroke={VERDE} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        {/* Brillo en el ojo */}
        <circle cx="108.6" cy="35.5" r=".9" fill="#fff" />
      </g>
    </svg>
  )
}

// Borde ondulado suave (lomas suaves) para las portadas secundarias.
export function BordeOnda({ className = '' }) {
  return (
    // Una sola curva suave de lado a lado: la portada "cae" un poco en el centro.
    // Es una figura del color del fondo (no border-radius), así no se deforma en pantallas anchas.
    <svg viewBox="0 0 1200 40" preserveAspectRatio="none" className={`block h-8 ${className}`} aria-hidden="true">
      <path d="M0 0 C320 46 880 46 1200 0 V40 H0 Z" fill="var(--color-fondo)" />
    </svg>
  )
}

// Subrayado hecho a mano para resaltar una palabra.
export function Garabato({ className = '', color = VERDE }) {
  return (
    <svg viewBox="0 0 120 14" preserveAspectRatio="none" className={className} aria-hidden="true">
      <path d="M3 9 Q 28 2 58 8 T 117 6" stroke={color} strokeWidth="5" strokeLinecap="round" fill="none" />
    </svg>
  )
}

// Bolsa de compras vacía (carrito vacío).
export function BolsaVacia({ className = '' }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <circle cx="60" cy="64" r="50" fill={AMARILLO} opacity=".35" />
      <path d="M44 42 a16 16 0 0 1 32 0" stroke={AZUL} strokeWidth="5" fill="none" strokeLinecap="round" />
      <path d="M30 42 h60 l-5 52 a8 8 0 0 1 -8 7 H43 a8 8 0 0 1 -8 -7 Z" fill={VERDE} stroke={AZUL} strokeWidth="4" strokeLinejoin="round" />
      <path d="M48 66 h24 M48 66 l7 -6 M48 66 l7 6" stroke="#fff" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx="96" cy="30" r="3" fill={AZUL} /><circle cx="22" cy="36" r="2.5" fill={VERDE} /><circle cx="100" cy="80" r="2" fill={VERDE} />
    </svg>
  )
}

// Lupa con signo de pregunta (sin resultados).
export function LupaVacia({ className = '' }) {
  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <circle cx="60" cy="64" r="50" fill={AMARILLO} opacity=".35" />
      <circle cx="54" cy="54" r="24" fill="#fff" stroke={AZUL} strokeWidth="6" />
      <path d="M72 72 L92 92" stroke={AZUL} strokeWidth="9" strokeLinecap="round" />
      <path d="M47 48 q0 -8 8 -8 q8 0 8 7 q0 5 -7 7 v4" stroke={VERDE} strokeWidth="4.5" strokeLinecap="round" fill="none" />
      <circle cx="56" cy="65" r="2.8" fill={VERDE} />
    </svg>
  )
}

// Confeti de celebración (se va solo). Se dispara cambiando `clave`.
export function Confeti({ cantidad = 70 }) {
  const [piezas] = useState(() =>
    Array.from({ length: cantidad }, (_, i) => ({
      id: i,
      left: Math.random() * 100,
      color: [AMARILLO, VERDE, AZUL, '#f04438', '#ffffff'][i % 5],
      ancho: 6 + Math.random() * 6,
      alto: 8 + Math.random() * 10,
      redondo: Math.random() > 0.7,
      style: {
        '--dur': `${2.2 + Math.random() * 1.6}s`,
        '--retraso': `${Math.random() * 0.4}s`,
        '--deriva': `${(Math.random() - 0.5) * 160}px`,
        '--giro': `${(Math.random() - 0.5) * 1080}deg`,
      },
    })),
  )
  const [visible, setVisible] = useState(true)
  useEffect(() => {
    const t = setTimeout(() => setVisible(false), 4200)
    return () => clearTimeout(t)
  }, [])
  if (!visible) return null
  return (
    <div aria-hidden="true">
      {piezas.map((p) => (
        <span
          key={p.id}
          className="confeti"
          style={{
            ...p.style,
            left: `${p.left}%`,
            width: p.ancho,
            height: p.redondo ? p.ancho : p.alto,
            background: p.color,
            borderRadius: p.redondo ? '50%' : 2,
            boxShadow: p.color === '#ffffff' ? '0 0 0 1px rgb(27 42 122 / .15)' : undefined,
          }}
        />
      ))}
    </div>
  )
}

// Pantalla de carga con la moto y frases rotando.
const FRASES = ['Arreando los pedidos…', 'Buscando lo mejor de aquí…', 'Prendiendo el fogón…', 'Ya casi, compa…']
export function CargandoTrae() {
  const [i, setI] = useState(0)
  useEffect(() => {
    const t = setInterval(() => setI((n) => (n + 1) % FRASES.length), 1400)
    return () => clearInterval(t)
  }, [])
  return (
    <div className="flex flex-col items-center py-20" role="status">
      <MascotaTrae className="w-44" animado />
      <div className="mt-2 h-1.5 w-40 overflow-hidden rounded-full bg-linea">
        <div className="h-full w-1/3 animate-[viento_1.1s_linear_infinite] rounded-full bg-trae-verde" />
      </div>
      <p key={i} className="mt-4 animate-entrar font-display text-lg font-bold text-trae-azul/80">{FRASES[i]}</p>
    </div>
  )
}

// Seguimiento: una carretera por la que avanza la moto de TRÁE.
const PARADAS = [
  { label: 'Confirmado', icono: CircleCheck },
  { label: 'Preparando', icono: ChefHat },
  { label: 'En camino', icono: Bike },
  { label: 'Entregado', icono: House },
]
const POS = [6, 36, 66, 94]

export function RutaPedido({ estado }) {
  const etapa = etapaDe(estado)
  const actual = Math.min(etapa, 3)
  const avance = etapa >= 4 ? 100 : POS[actual]
  return (
    <div className="pt-14">
      <div className="relative h-3.5 rounded-full bg-trae-azul/15">
        <div className="absolute inset-y-0 left-0 rounded-full bg-trae-verde transition-[width] duration-1000 ease-out" style={{ width: `${avance}%` }} />
        <div className="absolute inset-x-3 top-1/2 -translate-y-1/2 border-t-2 border-dashed border-white/70" />
        {PARADAS.map((p, i) => {
          const hecha = i < etapa || etapa >= 4
          const Icono = p.icono
          return (
            <span
              key={p.label}
              className={`absolute top-1/2 grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full ring-4 ring-trae-amarillo transition ${
                hecha ? 'bg-trae-verde text-white' : i === actual ? 'bg-white text-trae-verde' : 'bg-white text-suave/50'
              }`}
              style={{ left: `${POS[i]}%` }}
            >
              <Icono className="size-3.5" strokeWidth={3} />
            </span>
          )
        })}
        <MotoTrae
          lineas={etapa < 4}
          animada={etapa < 4}
          className="absolute bottom-3 w-[4.5rem] -translate-x-[70%] transition-[left] duration-1000 ease-out"
          style={{ left: `${POS[actual]}%` }}
        />
      </div>
      <div className="relative mt-2 h-4 text-[11px] font-extrabold">
        {PARADAS.map((p, i) => (
          <span
            key={p.label}
            className={`absolute whitespace-nowrap ${i <= actual || etapa >= 4 ? 'text-trae-azul' : 'text-trae-azul/45'}`}
            style={{ left: `${POS[i]}%`, transform: `translateX(${i === 0 ? '-25%' : i === 3 ? '-75%' : '-50%'})` }}
          >
            {p.label}
          </span>
        ))}
      </div>
    </div>
  )
}
