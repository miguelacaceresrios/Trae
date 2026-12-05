import { useState } from 'react'
import { iniciarSesion } from '../lib/db'

export default function Login({ titulo, children }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [enviando, setEnviando] = useState(false)

  const entrar = async (e) => {
    e.preventDefault()
    setError('')
    setEnviando(true)
    try {
      await iniciarSesion(email, password)
    } catch (err) {
      setError(err.message)
    }
    setEnviando(false)
  }

  return (
    <form onSubmit={entrar} className="card mx-auto mt-6 max-w-sm space-y-3 p-5">
      <h1 className="text-xl font-extrabold">{titulo}</h1>
      <div>
        <label className="label" htmlFor="email">Correo</label>
        <input id="email" className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </div>
      <div>
        <label className="label" htmlFor="password">Contraseña</label>
        <input id="password" className="input" type="password" required autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
      </div>
      {error && <p className="text-sm font-semibold text-red-700">{error}</p>}
      <button className="btn-verde w-full" disabled={enviando}>{enviando ? 'Entrando…' : 'Entrar'}</button>
      {children}
    </form>
  )
}
