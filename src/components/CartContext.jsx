import { createContext, useContext, useEffect, useMemo, useState } from 'react'

const CartContext = createContext(null)
const STORAGE_KEY = 'ibachic_cart'

function readCart() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    if (!Array.isArray(saved)) return []
    return saved.filter((item) => item && item.id != null && Number.isInteger(Number(item.quantity)) && Number(item.quantity) > 0)
  } catch {
    return []
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(readCart)
  useEffect(() => {
    const syncCart = (event) => {
      if (event.key === STORAGE_KEY) setItems(readCart())
    }
    window.addEventListener('storage', syncCart)
    return () => window.removeEventListener('storage', syncCart)
  }, [])

  const save = (next) => {
    setItems(next)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    } catch {
      // Keep the cart usable for this session if storage is unavailable.
    }
  }
  const add = (product) => save(items.some((item) => item.id === product.id)
    ? items.map((item) => item.id === product.id ? { ...item, quantity: item.quantity + 1 } : item)
    : [...items, { ...product, quantity: 1 }])
  const setQuantity = (id, quantity) => save(quantity < 1
    ? items.filter((item) => item.id !== id)
    : items.map((item) => item.id === id ? { ...item, quantity } : item))
  const clear = () => save([])
  const value = useMemo(() => ({ items, add, setQuantity, clear, count: items.reduce((n, item) => n + item.quantity, 0) }), [items])
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const value = useContext(CartContext)
  if (!value) throw new Error('useCart must be used inside CartProvider')
  return value
}
