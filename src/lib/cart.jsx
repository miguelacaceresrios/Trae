import { createContext, useContext, useEffect, useState } from 'react'

const KEY = 'trae_carrito'
const CartContext = createContext(null)

const inicial = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || { comercioId: null, items: {} }
  } catch {
    return { comercioId: null, items: {} }
  }
}

// Un carrito es de un solo comercio (cada pedido va a un comercio).
export function CartProvider({ children }) {
  const [cart, setCart] = useState(inicial)

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(cart))
    } catch {}
  }, [cart])

  const cambiar = (comercioId, productoId, delta) => {
    setCart((c) => {
      const base = c.comercioId === comercioId ? c : { comercioId, items: {} }
      const cant = Math.max(0, (base.items[productoId] || 0) + delta)
      const items = { ...base.items, [productoId]: cant }
      if (!cant) delete items[productoId]
      return { comercioId: Object.keys(items).length ? comercioId : null, items }
    })
  }

  const vaciar = () => setCart({ comercioId: null, items: {} })
  const cantidad = Object.values(cart.items).reduce((s, n) => s + n, 0)

  return <CartContext.Provider value={{ cart, cambiar, vaciar, cantidad }}>{children}</CartContext.Provider>
}

export const useCart = () => useContext(CartContext)
