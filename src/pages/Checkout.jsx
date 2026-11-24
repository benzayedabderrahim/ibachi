import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { createOrder, fetchStoreSettings } from '../api'
import { useCart } from '../components/CartContext'
import tunisiaFlag from '../assets/flag.png'
import tunisianCities from '../data/tunisianCities.json'

const money = (value) => `${Number(value).toFixed(2)} TND`
const cityByName = new Map(tunisianCities.map(({ city, postal_code }) => [city, postal_code]))

function Step({ number, label, state }) {
  return <div className={`checkout-step ${state}`}><span>{state === 'done' ? '✓' : number}</span><b>{label}</b></div>
}

function CartIcon({ type }) {
  if (type === 'truck') return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h11v11H3zM14 10h4l3 3v4h-7zM7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM18 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" /></svg>
  return <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 20 6v5c0 5-3.4 8.5-8 10-4.6-1.5-8-5-8-10V6l8-3Zm0 3.1L7 8v3c0 3.5 2.1 6 5 7.3 2.9-1.3 5-3.8 5-7.3V8l-5-1.9Zm-1 8.5-2.2-2.2 1.4-1.4 1.1 1.1 2.5-2.5 1.4 1.4-3.9 3.6-.3.3Z" /></svg>
}

export default function Checkout() {
  const { items, setQuantity, clear } = useCart()
  const [deliveryFee, setDeliveryFee] = useState(null)
  const [settingsError, setSettingsError] = useState(false)
  const [form, setForm] = useState({ full_name: '', address: '', city: '', postal_code: '', phone: '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [orderNumber, setOrderNumber] = useState('')
  const subtotal = useMemo(() => items.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0), [items])
  const articleCount = items.reduce((sum, item) => sum + item.quantity, 0)

  const loadDeliveryFee = useCallback(async () => {
    setSettingsError(false)
    try {
      const settings = await fetchStoreSettings()
      setDeliveryFee(Number(settings.delivery_fee))
    } catch {
      setSettingsError(true)
    }
  }, [])

  useEffect(() => { loadDeliveryFee() }, [loadDeliveryFee])

  const update = (key) => (event) => setForm((prev) => ({ ...prev, [key]: event.target.value }))
  const updatePhone = (event) => setForm((prev) => ({ ...prev, phone: event.target.value.replace(/\D/g, '').slice(0, 8) }))

  const submit = async (event) => {
    event.preventDefault()
    if (!/^[24579]\d{7}$/.test(form.phone)) {
      setError('Saisissez un numéro tunisien valide à 8 chiffres.')
      return
    }
    setError('')
    setBusy(true)
    try {
      const order = await createOrder({
        ...form,
        phone: `+216${form.phone}`,
        items: items.map((item) => ({ product: item.id, quantity: item.quantity })),
      })
      setOrderNumber(order.ticket_number || order.reference || order.id)
      clear()
    } catch (err) {
      const data = err?.response?.data
      setError(data && typeof data === 'object' ? Object.values(data).flat().join(' ') : 'Votre commande n’a pas pu être envoyée. Réessayez.')
    } finally {
      setBusy(false)
    }
  }

  if (orderNumber) return <section className="checkout-wrap"><div className="checkout-success"><span>✓</span><h1>Commande envoyée</h1><p>Votre demande a bien été transmise à IbaChic.</p><div className="order-ticket"><small>Votre numéro de ticket</small><strong>{orderNumber}</strong><span>Conservez ce numéro pour suivre votre livraison.</span></div><Link className="checkout-submit" to="/track">Suivre ma commande</Link><Link className="checkout-continue" to="/">Continuer mes achats</Link></div></section>
  if (!items.length) return <section className="checkout-wrap"><div className="checkout-empty"><h1>Votre panier est vide</h1><p>Ajoutez un produit avant de passer commande.</p><Link className="checkout-submit" to="/">Découvrir les produits</Link></div></section>

  return <section className="checkout-wrap">
    <div className="checkout-steps" aria-label="Étapes de commande">
      <Step number="1" label="Panier" state="done" />
      <span className="checkout-step-line" />
      <Step number="2" label="Informations" state="active" />
      <span className="checkout-step-line" />
      <Step number="3" label="Confirmation" state="upcoming" />
    </div>
    <header className="checkout-heading"><h1>Finaliser votre commande</h1><span>Livraison partout en Tunisie</span></header>

    <div className="checkout-layout">
      <form className="checkout-form" onSubmit={submit}>
        <div className="checkout-form-heading"><h2>Vos coordonnées</h2><p>Où devons-nous livrer votre commande&nbsp;?</p></div>
        <label>Nom complet<input autoComplete="name" placeholder="Prénom et nom" value={form.full_name} onChange={update('full_name')} required minLength="2" /></label>
        <label>Adresse<input autoComplete="street-address" placeholder="Rue, numéro, appartement" value={form.address} onChange={update('address')} required /></label>
        <div className="checkout-fields">
          <label>Ville<select autoComplete="address-level2" value={form.city} onChange={(event) => { const city = event.target.value; setForm((prev) => ({ ...prev, city, postal_code: cityByName.get(city) || '' })) }} required><option value="" disabled>Sélectionner une ville</option>{tunisianCities.map(({ city }) => <option key={city} value={city}>{city}</option>)}</select></label>
          <label>Code postal<input inputMode="numeric" pattern="\d{4}" maxLength="4" autoComplete="postal-code" placeholder="8000" value={form.postal_code} onChange={(event) => setForm((prev) => ({ ...prev, postal_code: event.target.value.replace(/\D/g, '').slice(0, 4) }))} required title="Code postal tunisien à 4 chiffres" /></label>
        </div>
        <label>Téléphone tunisien<span className="phone-input"><span className="phone-prefix"><img className="phone-flag" src={tunisiaFlag} alt="Tunisie" /> +216 <span className="phone-chevron">⌄</span></span><input type="tel" autoComplete="tel-national" inputMode="numeric" placeholder="20 000 000" value={form.phone} onChange={updatePhone} required /></span></label>
        <small className="phone-help">8 chiffres. Nous vous appellerons pour confirmer la livraison.</small>
        {settingsError && <div className="delivery-error" role="alert"><span>ⓘ</span><p>Impossible de charger les frais de livraison. Réessayez plus tard.</p><button type="button" onClick={loadDeliveryFee}>Réessayer</button></div>}
        {error && <p className="checkout-error" role="alert">{error}</p>}
        <button className="checkout-submit" type="submit" disabled={busy || deliveryFee === null}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3M6 10h12l1 11H5l1-11Zm6 4v3" /></svg>{busy ? 'Envoi en cours…' : 'Commander'}</button>
        <small className="checkout-privacy">Vos informations sont utilisées uniquement pour la livraison.</small>
      </form>

      <aside className="checkout-summary">
        <div className="checkout-summary-heading"><h2>Votre panier</h2><span>{articleCount} {articleCount === 1 ? 'article' : 'articles'}</span></div>
        <ul>{items.map((item) => <li className="checkout-item" key={item.id}>
          <div className="checkout-item-image">{item.image ? <img src={item.image} alt="" /> : <span>{item.name.slice(0, 1)}</span>}</div>
          <div className="checkout-item-info"><strong>{item.name}</strong><small>Réf. {item.mat}</small><div className="cart-quantity"><button type="button" aria-label={`Retirer un ${item.name}`} onClick={() => setQuantity(item.id, item.quantity - 1)}>−</button><span>{item.quantity}</span><button type="button" aria-label={`Ajouter un ${item.name}`} disabled={item.quantity >= item.stock} onClick={() => setQuantity(item.id, item.quantity + 1)}>+</button></div></div>
          <div className="checkout-item-price"><b>{money(Number(item.price) * item.quantity)}</b><button className="cart-remove" type="button" onClick={() => setQuantity(item.id, 0)}>Supprimer</button></div>
        </li>)}</ul>
        <div className="checkout-totals"><p><span>Sous-total</span><strong>{money(subtotal)}</strong></p><p><span>Livraison</span><strong>{settingsError ? <span className="checkout-skeleton" /> : deliveryFee === null ? <span className="checkout-skeleton" /> : money(deliveryFee)}</strong></p><p className="checkout-total"><span>Total</span><strong>{deliveryFee === null ? <span className="checkout-skeleton total-skeleton" /> : money(subtotal + deliveryFee)}</strong></p></div>
        <div className="checkout-trust"><span><CartIcon type="truck" />Livraison en Tunisie</span><span><CartIcon type="shield" />Commande sécurisée</span></div>
        <Link className="checkout-continue" to="/">← Continuer mes achats</Link>
      </aside>
    </div>
  </section>
}
