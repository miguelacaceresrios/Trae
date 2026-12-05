import { Component } from 'react'
import { RotateCcw, TriangleAlert } from 'lucide-react'

// Si una pantalla falla al dibujarse, muestra un mensaje amable en lugar de
// dejar la app en blanco. Se reinicia al cambiar de página (prop `clave`).
export default class ErrorBoundary extends Component {
  state = { error: null }

  static getDerivedStateFromError(error) {
    return { error }
  }

  componentDidCatch(error, info) {
    console.error('Error en pantalla:', error, info?.componentStack)
  }

  componentDidUpdate(prev) {
    if (prev.clave !== this.props.clave && this.state.error) this.setState({ error: null })
  }

  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="card mx-auto mt-6 flex max-w-md flex-col items-center p-8 text-center">
        <span className="mb-3 grid size-16 place-items-center rounded-full bg-trae-amarillo-claro">
          <TriangleAlert className="size-8 text-trae-azul" />
        </span>
        <h1 className="text-xl font-black">Algo salió mal en esta pantalla</h1>
        <p className="mt-1 text-sm text-suave">No es tu culpa. Intenta de nuevo; si sigue pasando, escríbenos por WhatsApp.</p>
        <div className="mt-5 flex gap-2">
          <button className="btn-verde" onClick={() => window.location.reload()}><RotateCcw className="size-4" /> Reintentar</button>
          <a href="#/" className="btn-borde" onClick={() => this.setState({ error: null })}>Ir al inicio</a>
        </div>
      </div>
    )
  }
}
