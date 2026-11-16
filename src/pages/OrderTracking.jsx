import { useState } from 'react'
import { Link } from 'react-router-dom'

import { trackOrder } from '../api'

const STATUS_LABELS = {
  in_progress: 'En cours de préparation',
  taken_by_delivery: 'Pris en charge par le livreur',
  delivered: 'Livré',
}

const money = (amount) => `${Number(amount).toFixed(2)} TND`

export default function OrderTracking() {
  const [form, setForm] = useState({ ticket_number: '', full_name: '', phone: '' })
  const [order, setOrder] = useState(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    setOrder(null)
    setError('')
    setBusy(true)
    try {
      const result = await trackOrder({ ...form, phone: `+216${form.phone}` })
      setOrder(result)
    } catch (err) {
      const data = err?.response?.data
      setError(data && typeof data === 'object'
        ? Object.values(data).flat().join(' ')
        : 'Impossible de retrouver cette commande. Vérifiez les informations puis réessayez.')
    } finally {
      setBusy(false)
    }
  }

  return <section className="track-wrap">
    <header className="checkout-heading"><p>IBACHIC · LIVRAISON</p><h1>Suivre ma commande</h1><span>Entrez votre ticket et vos coordonnées pour voir le statut.</span></header>
    <div className="track-card">
      <form className="checkout-form track-form" onSubmit={submit}>
        <h2>Retrouver votre commande</h2>
        <label>Numéro de ticket<input value={form.ticket_number} onChange={(event) => setForm((prev) => ({ ...prev, ticket_number: event.target.value.replace(/\D/g, '').slice(0, 9) }))} inputMode="numeric" pattern="\d{8,9}" minLength="8" maxLength="9" placeholder="Ex. 01161126" required /></label>
        <label>Nom complet<input value={form.full_name} onChange={(event) => setForm((prev) => ({ ...prev, full_name: event.target.value }))} autoComplete="name" placeholder="Le nom de la commande" required minLength="2" /></label>
        <label>Téléphone tunisien<span className="phone-input"><span className="phone-prefix"><span aria-hidden="true">🇹🇳</span> +216</span><input type="tel" value={form.phone} onChange={(event) => setForm((prev) => ({ ...prev, phone: event.target.value.replace(/\D/g, '').slice(0, 8) }))} inputMode="numeric" autoComplete="tel-national" placeholder="20 000 000" required /></span></label>
        {error && <p className="checkout-error" role="alert">{error}</p>}
        <button className="checkout-submit" type="submit" disabled={busy || form.ticket_number.length < 8 || form.phone.length !== 8}>{busy ? 'Recherche en cours…' : 'Rechercher ma commande'}</button>
        <Link className="checkout-continue" to="/">← Continuer mes achats</Link>
      </form>
      {order && <section className="track-result" aria-live="polite">
        <div className="track-result-head"><div><small>Commande</small><h2>{order.ticket_number}</h2></div><span className={`track-status status-${order.status}`}>{STATUS_LABELS[order.status] || order.status}</span></div>
        <p className="track-date">Créée le {new Date(order.created_at).toLocaleString('fr-FR')}</p>
        <ul className="track-items">{order.items.map((item, index) => <li className="track-item" key={`${item.product_id}-${index}`}>
          <div className="track-item-image">{item.image ? <img src={item.image} alt={item.product_name} /> : <span>{item.product_name.slice(0, 1)}</span>}</div>
          <div className="track-item-name"><span>{item.product_name}</span><small>Réf. {item.product_reference} · Qté {item.quantity}</small></div>
          <strong>{money(item.line_total)}</strong>
        </li>)}</ul>
        <section className="track-history"><h3>Historique du statut</h3><ol>{order.status_history.map((event, index) => <li className="track-history-event" key={`${event.status}-${event.changed_at}-${index}`}><span className={`track-history-dot status-${event.status}`} /><div><strong>{STATUS_LABELS[event.status] || event.status}</strong><time dateTime={event.changed_at}>{new Date(event.changed_at).toLocaleString('fr-FR')}</time></div></li>)}</ol></section>
        <div className="track-total"><span>Total avec livraison</span><strong>{money(order.total)}</strong></div>
      </section>}
    </div>
  </section>
}
