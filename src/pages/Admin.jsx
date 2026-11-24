import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import {
  adminLogin,
  clearToken,
  createDeliveryStaff,
  createProduct,
  deleteProduct,
  deleteOrder,
  fetchProducts,
  fetchOrders,
  fetchDeliveryStaff,
  fetchStoreSettings,
  getToken,
  updateProduct,
  updateOrder,
  updateStoreSettings,
} from '../api'
import { CATEGORIES } from '../config'
import SearchBar from '../components/SearchBar'

const CATEGORY_LABELS = {
  women: 'Femmes',
  men: 'Hommes',
  kids: 'Enfants',
  accessories: 'Accessoires',
}

const PAGE_SIZE = 12

const EMPTY_FORM = {
  name: '',
  category: 'women',
  price: '',
  stock: '',
  description: '',
  dispo: true,
}

function formFrom(product) {
  if (!product) return EMPTY_FORM
  return {
    name: product.name || '',
    category: product.category || 'women',
    price: product.price ?? '',
    stock: product.stock ?? '',
    description: product.description || '',
    dispo: Boolean(product.dispo),
  }
}

function LoginScreen({ onLoggedIn }) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setBusy(true)
    try {
      await adminLogin(username, password)
      onLoggedIn()
    } catch {
      setError('Identifiants invalides.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="admin-login">
      <form className="admin-card" onSubmit={submit}>
        <h1 className="admin-brand"><span>Iba</span>Chic</h1>
        <p className="admin-sub">Espace de gestion</p>
        <label>
          Identifiant
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoFocus />
        </label>
        <label>
          Mot de passe
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        {error && <p className="admin-error">{error}</p>}
        <button type="submit" disabled={busy}>{busy ? 'Connexion...' : 'Se connecter'}</button>
      </form>
    </div>
  )
}

function ProductForm({ editing, onDone, onCancel }) {
  const isEdit = Boolean(editing)
  const [form, setForm] = useState(formFrom(editing))
  const [imageFile, setImageFile] = useState(null)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    setForm(formFrom(editing))
    setImageFile(null)
    setMessage(null)
  }, [editing])

  const update = (key) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForm((f) => ({ ...f, [key]: value }))
  }

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setMessage(null)
    const fields = {
      name: form.name,
      category: form.category,
      price: form.price || 0,
      stock: form.stock || 0,
      description: form.description,
      dispo: form.dispo,
    }
    try {
      if (isEdit) {
        const saved = await updateProduct(editing.id, fields, imageFile)
        setMessage({ type: 'ok', text: `Produit modifié — réf. ${saved.mat}` })
        onDone()
      } else {
        const created = await createProduct(fields, imageFile)
        setMessage({ type: 'ok', text: `Produit "${form.name}" ajouté — réf. ${created.mat}` })
        setForm(EMPTY_FORM)
        setImageFile(null)
        e.target.reset()
        onDone()
      }
    } catch (err) {
      const data = err?.response?.data
      const text =
        data && typeof data === 'object'
          ? Object.entries(data).map(([k, v]) => `${k}: ${v}`).join(' · ')
          : 'Échec de l’enregistrement du produit.'
      setMessage({ type: 'err', text })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="admin-form" onSubmit={submit}>
      <div className="admin-form-head">
        <h2>{isEdit ? `Modifier — ${editing.mat}` : 'Ajouter un produit'}</h2>
        {isEdit && (
          <button type="button" className="admin-cancel" onClick={onCancel}>Annuler</button>
        )}
      </div>
      {!isEdit && (
        <p className="admin-hint">
          La référence (matricule) est générée automatiquement à partir de la catégorie et du nom.
        </p>
      )}
      <div className="admin-grid">
        <label>
          Nom*
          <input value={form.name} onChange={update('name')} required />
        </label>
        <label>
          Catégorie*
          <select value={form.category} onChange={update('category')}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
            ))}
          </select>
        </label>
        <label>
          Prix (TND)*
          <input type="number" step="0.01" min="0" value={form.price} onChange={update('price')} required />
        </label>
        <label>
          Stock
          <input type="number" min="0" value={form.stock} onChange={update('stock')} />
        </label>
        <label className="admin-checkbox">
          <input type="checkbox" checked={form.dispo} onChange={update('dispo')} />
          Disponible
        </label>
        <label className="admin-full">
          Description
          <textarea rows="3" value={form.description} onChange={update('description')} />
        </label>
        <label className="admin-full">
          Image {isEdit && <span className="admin-note">(laisser vide pour garder la photo actuelle)</span>}
          <input
            key={editing?.id || 'new'}
            type="file"
            accept="image/*"
            onChange={(e) => setImageFile(e.target.files[0] || null)}
          />
        </label>
        {isEdit && editing.image && !imageFile && (
          <img className="admin-current-img" src={editing.image} alt={editing.name} />
        )}
      </div>
      {message && <p className={message.type === 'ok' ? 'admin-ok' : 'admin-error'}>{message.text}</p>}
      <button type="submit" disabled={busy}>
        {busy ? 'Enregistrement...' : isEdit ? 'Enregistrer les modifications' : 'Ajouter le produit'}
      </button>
    </form>
  )
}

function ProductCards({ products, onEdit, onDelete, onAdjustStock, selectedIds, onToggleSelect }) {
  return (
    <div className="admin-products">
      {products.map((p) => (
        <div className="admin-product" key={p.id}>
          <div className="admin-product-thumb">
            <label className="admin-product-select"><input type="checkbox" checked={selectedIds.has(p.id)} onChange={() => onToggleSelect(p.id)} aria-label={`Sélectionner ${p.name}`} /></label>
            {p.image ? (
              <img src={p.image} alt={p.name} loading="lazy" />
            ) : (
              <span className="admin-product-noimg">IbaChic</span>
            )}
            {!p.dispo && <span className="admin-product-badge">Indisponible</span>}
          </div>
          <div className="admin-product-info">
            <span className="admin-product-ref">{p.mat}</span>
            <strong>{p.name}</strong>
            <span className="admin-product-meta">
              {CATEGORY_LABELS[p.category] || p.category} · {Number(p.price).toFixed(2)} TND
            </span>
            <div className="admin-stock">
              <span>Stock</span>
              <button
                type="button"
                className="admin-stock-btn"
                onClick={() => onAdjustStock(p, -1)}
                disabled={p.stock <= 0}
                aria-label="Diminuer stock"
              >−</button>
              <span className="admin-stock-val">{p.stock}</span>
              <button
                type="button"
                className="admin-stock-btn"
                onClick={() => onAdjustStock(p, +1)}
                aria-label="Augmenter stock"
              >+</button>
            </div>
          </div>
          <div className="admin-product-actions">
            <button className="admin-edit" onClick={() => onEdit(p)}>Modifier</button>
            <button className="admin-del" onClick={() => onDelete(p)}>Supprimer</button>
          </div>
        </div>
      ))}
    </div>
  )
}

function Pagination({ page, pageCount, onChange }) {
  if (pageCount <= 1) return null
  return (
    <div className="admin-pagination">
      <button onClick={() => onChange(page - 1)} disabled={page <= 1}>‹ Précédent</button>
      <span>Page {page} / {pageCount}</span>
      <button onClick={() => onChange(page + 1)} disabled={page >= pageCount}>Suivant ›</button>
    </div>
  )
}

export default function Admin() {
  const [authed, setAuthed] = useState(Boolean(getToken()))
  const [products, setProducts] = useState([])
  const [selectedProductIds, setSelectedProductIds] = useState(() => new Set())
  const [editing, setEditing] = useState(null)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [orders, setOrders] = useState([])
  const [deliveryStaff, setDeliveryStaff] = useState([])
  const [staffForm, setStaffForm] = useState({ first_name: '', last_name: '', phone: '', password: '' })
  const [staffBusy, setStaffBusy] = useState(false)
  const [showStaffPassword, setShowStaffPassword] = useState(false)
  const [deliveryFee, setDeliveryFee] = useState('')
  const [adminMessage, setAdminMessage] = useState('')
  const [activeTab, setActiveTab] = useState('orders')
  const formRef = useRef(null)

  const loadProducts = useCallback(() => {
    fetchProducts()
      .then(setProducts)
      .catch(() => setProducts([]))
  }, [])

  useEffect(() => {
    if (authed) loadProducts()
  }, [authed, loadProducts])

  const loadOrdersAndSettings = useCallback(() => {
    fetchOrders().then(setOrders).catch(() => setOrders([]))
    fetchStoreSettings().then((settings) => setDeliveryFee(settings.delivery_fee)).catch(() => {})
  }, [])

  useEffect(() => {
    if (authed) loadOrdersAndSettings()
  }, [authed, loadOrdersAndSettings])

  const loadDeliveryStaff = useCallback(() => {
    fetchDeliveryStaff().then(setDeliveryStaff).catch(() => setDeliveryStaff([]))
  }, [])

  useEffect(() => {
    if (authed) loadDeliveryStaff()
  }, [authed, loadDeliveryStaff])

  // Search across name, description, and reference.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return products
    return products.filter((p) =>
      [p.name, p.description, p.mat]
        .filter(Boolean)
        .some((field) => field.toLowerCase().includes(q)),
    )
  }, [products, query])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))

  // Keep the page within bounds whenever the filtered set shrinks.
  useEffect(() => {
    if (page > pageCount) setPage(pageCount)
  }, [page, pageCount])

  // Reset to first page when the search query changes.
  useEffect(() => {
    setPage(1)
  }, [query])

  const pageItems = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const logout = () => {
    clearToken()
    setAuthed(false)
  }

  const saveDeliveryFee = async (event) => {
    event.preventDefault()
    try {
      await updateStoreSettings({ delivery_fee: deliveryFee })
      setAdminMessage('Frais de livraison enregistrés.')
    } catch {
      setAdminMessage('Enregistrement impossible.')
    }
  }

  const addDeliveryStaff = async (event) => {
    event.preventDefault()
    setStaffBusy(true)
    setAdminMessage('')
    try {
      await createDeliveryStaff({ ...staffForm, phone: staffForm.phone.replace(/\D/g, '') })
      setStaffForm({ first_name: '', last_name: '', phone: '', password: '' })
      setAdminMessage('Compte livreur créé. Il peut se connecter avec son numéro et son mot de passe.')
      loadDeliveryStaff()
    } catch (error) {
      setAdminMessage(error?.response?.data?.detail || 'Création du compte impossible. Vérifiez le numéro et le mot de passe.')
    } finally {
      setStaffBusy(false)
    }
  }

  const changeOrderStatus = async (order, status) => {
    if (status === 'taken_by_delivery' && !order.delivery_staff) {
      setAdminMessage('Sélectionnez un livreur avant de confier la commande.')
      return
    }
    try {
      await updateOrder(order.id, { status })
      loadOrdersAndSettings()
    } catch {
      setAdminMessage('Impossible de modifier cette commande.')
    }
  }

  const moveOrderToTrash = async (order) => {
    if (!window.confirm(`Déplacer la commande ${order.ticket_number || order.reference} vers la corbeille ?`)) return
    try { await updateOrder(order.id, { status: 'D' }); loadOrdersAndSettings() }
    catch { setAdminMessage('Impossible de supprimer cette commande. Le backend doit autoriser le statut D.') }
  }

  const permanentlyDeleteOrder = async (order) => {
    if (!window.confirm(`Supprimer définitivement la commande ${order.ticket_number || order.reference} ? Cette action est irréversible.`)) return
    try { await deleteOrder(order.id); loadOrdersAndSettings() }
    catch { setAdminMessage('La suppression définitive a échoué.') }
  }

  const handleEdit = (product) => {
    setEditing(product)
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const handleSaved = () => {
    loadProducts()
    setEditing(null)
  }

  const handleDelete = async (product) => {
    if (!window.confirm(`Supprimer "${product.name}" ?`)) return
    try {
      await deleteProduct(product.id)
      if (editing?.id === product.id) setEditing(null)
      loadProducts()
    } catch {
      alert('Suppression impossible (session expirée ?). Reconnectez-vous.')
    }
  }

  const toggleProductSelection = (id) => {
    setSelectedProductIds((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const handleDeleteSelected = async () => {
    const selectedProducts = products.filter((product) => selectedProductIds.has(product.id))
    if (!selectedProducts.length || !window.confirm(`Supprimer les ${selectedProducts.length} produits sélectionnés ?`)) return
    try {
      await Promise.all(selectedProducts.map((product) => deleteProduct(product.id)))
      if (selectedProductIds.has(editing?.id)) setEditing(null)
      setSelectedProductIds(new Set())
      loadProducts()
      setAdminMessage(`${selectedProducts.length} produit(s) supprimé(s).`)
    } catch {
      loadProducts()
      setAdminMessage('Certaines suppressions ont échoué. Vérifiez votre session puis réessayez.')
    }
  }

  const handleAdjustStock = async (product, delta) => {
    const newStock = Math.max(0, (product.stock || 0) + delta)
    if (newStock === product.stock) return
    // Optimistic local update so the +/- feels instant; reload on failure.
    setProducts((prev) => prev.map((p) => (p.id === product.id ? { ...p, stock: newStock } : p)))
    try {
      await updateProduct(product.id, { stock: newStock }, null)
    } catch {
      loadProducts()
    }
  }

  if (!authed) return <LoginScreen onLoggedIn={() => setAuthed(true)} />

  return (
    <div className="admin-page">
      <header className="admin-header">
        <div className="admin-nav-brand"><span className="admin-brand-sm"><span>Iba</span>Chic</span><span className="admin-brand-label">GESTION</span><nav><button className={activeTab === 'orders' ? 'active' : ''} onClick={() => setActiveTab('orders')}>Commandes</button><button className={activeTab === 'products' ? 'active' : ''} onClick={() => setActiveTab('products')}>Produits</button><button className={activeTab === 'delivery-staff' ? 'active' : ''} onClick={() => setActiveTab('delivery-staff')}>Livreurs</button></nav></div>
        <div className="admin-header-actions"><button className={`admin-trash-link${activeTab === 'trash' ? ' active' : ''}`} title="Corbeille" aria-label="Ouvrir la corbeille" onClick={() => setActiveTab('trash')}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" /></svg><span>{orders.filter((o) => o.status === 'D').length || ''}</span></button><button className="admin-logout" onClick={logout}>Déconnexion</button></div>
      </header>
      {activeTab === 'delivery-staff' ? <div className="admin-dashboard">
        <div className="admin-page-title"><div><h1>Comptes livreurs</h1><p>Créez les accès à l’application de livraison. Seuls les nom, téléphone, adresse et total sont visibles.</p></div></div>
        <section className="admin-fee-panel delivery-staff-panel">
          <form className="delivery-staff-form" onSubmit={addDeliveryStaff}>
            <label>Prénom<input required value={staffForm.first_name} onChange={(e) => setStaffForm((s) => ({ ...s, first_name: e.target.value }))} autoComplete="given-name" /></label>
            <label>Nom<input required value={staffForm.last_name} onChange={(e) => setStaffForm((s) => ({ ...s, last_name: e.target.value }))} autoComplete="family-name" /></label>
            <label>Téléphone tunisien<input required inputMode="numeric" pattern="[0-9]{8}" maxLength={8} placeholder="20 000 000" value={staffForm.phone} onChange={(e) => setStaffForm((s) => ({ ...s, phone: e.target.value.replace(/\D/g, '').slice(0, 8) }))} autoComplete="tel-national" /></label>
            <label>Mot de passe<div className="delivery-password-field"><input required minLength={8} type={showStaffPassword ? 'text' : 'password'} value={staffForm.password} onChange={(e) => setStaffForm((s) => ({ ...s, password: e.target.value }))} autoComplete="new-password" /><button type="button" onClick={() => setShowStaffPassword((visible) => !visible)} aria-label={showStaffPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} title={showStaffPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>{showStaffPassword ? 'Masquer' : 'Afficher'}</button></div></label>
            <button type="submit" disabled={staffBusy}>{staffBusy ? 'Création…' : 'Créer le compte'}</button>
          </form>
          {adminMessage && <p className="admin-hint">{adminMessage}</p>}
        </section>
        <section className="admin-orders-panel delivery-staff-list">
          <h2>Équipe de livraison</h2>
          {deliveryStaff.length === 0 ? <p className="admin-hint">Aucun compte livreur. Actualisez après en avoir créé un.</p> : deliveryStaff.map((staff) => <article className="delivery-staff-row" key={staff.id}><div><strong>{staff.first_name} {staff.last_name}</strong><p>+216 {staff.phone}</p></div><span className={staff.is_active ? 'staff-active' : 'staff-inactive'}>{staff.is_active ? 'Actif' : 'Désactivé'}</span></article>)}
        </section>
      </div> : activeTab === 'trash' ? <div className="admin-dashboard">
        <div className="admin-page-title"><div><h1>Corbeille</h1><p>Les commandes supprimées restent ici jusqu’à leur suppression définitive.</p></div></div>
        <section className="admin-orders-panel admin-trash-panel">
          {orders.filter((order) => order.status === 'D').length === 0 ? <p className="admin-hint">La corbeille est vide.</p> : <div className="admin-orders">{orders.filter((order) => order.status === 'D').map((order) => <article className="admin-order" key={order.id}>
            <div><strong>{order.full_name}</strong><p>N° {order.ticket_number || order.reference} · {order.phone}</p></div><small>{order.items.map((item) => `${item.product_name} × ${item.quantity}`).join(' · ')}</small>
            <div className="admin-trash-actions"><button onClick={() => changeOrderStatus(order, 'in_progress')}>Restaurer</button><button className="admin-trash-delete" onClick={() => permanentlyDeleteOrder(order)}>Supprimer définitivement</button></div>
          </article>)}</div>}
        </section>
      </div> : activeTab === 'orders' ? <div className="admin-dashboard">
        <div className="admin-page-title"><div><h1>Commandes</h1><p>Suivez les commandes et gérez les frais de livraison.</p></div></div>
        <div className="admin-stats"><article><span>Commandes</span><strong>{orders.filter((order) => order.status !== 'D').length}</strong></article><article><span>En cours</span><strong>{orders.filter((order) => order.status === 'in_progress' || order.status === 'taken_by_delivery').length}</strong></article><article><span>Livrées</span><strong>{orders.filter((order) => order.status === 'delivered').length}</strong></article><article className="highlight"><span>Total encaissé</span><strong>{orders.filter((order) => order.status === 'delivered').reduce((sum, order) => sum + Number(order.total || 0), 0).toFixed(0)} TND</strong></article></div>
        <section className="admin-fee-panel">
          <form className="admin-delivery-form" onSubmit={saveDeliveryFee}>
            <label>Frais de livraison (TND)<input type="number" min="0" step="0.01" required value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} /></label>
            <button type="submit">Enregistrer les frais</button>
          </form>
          {adminMessage && <p className="admin-hint">{adminMessage}</p>}
          {orders.filter((order) => order.status !== 'D').length === 0 ? <p className="admin-hint">Aucune commande pour le moment.</p> : <div className="admin-orders">{orders.filter((order) => order.status !== 'D').map((order) => <article className="admin-order" key={order.id}>
            <div><strong>{order.ticket_number || order.reference} · {order.full_name}</strong><p>{order.phone} · {order.address}, {order.city} {order.postal_code}</p><small>{order.items.map((item) => `${item.product_name} × ${item.quantity}`).join(' · ')}</small></div>
            <div className="admin-order-total"><b>{Number(order.total).toFixed(2)} TND</b><select aria-label={`Livreur de ${order.ticket_number || order.reference}`} value={order.delivery_staff || ''} onChange={async (e) => { try { await updateOrder(order.id, { delivery_staff: e.target.value || null }); loadOrdersAndSettings() } catch { setAdminMessage('Impossible d’affecter ce livreur à la commande.') } }}><option value="">Choisir un livreur</option>{deliveryStaff.filter((staff) => staff.is_active).map((staff) => <option value={staff.id} key={staff.id}>{staff.first_name} {staff.last_name}</option>)}</select><select aria-label={`Statut de ${order.ticket_number || order.reference}`} value={order.status} onChange={(e) => changeOrderStatus(order, e.target.value)}><option value="in_progress">IN PROGRESS</option><option value="taken_by_delivery" disabled={!order.delivery_staff}>TAKEN BY THE DELIVERY</option><option value="delivered">DELIVERED</option></select><button className="admin-order-trash" title="Déplacer vers la corbeille" aria-label="Supprimer la commande" onClick={() => moveOrderToTrash(order)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" /></svg></button></div>
          </article>)}</div>}
        </section>
        <section className="admin-orders-panel">
          <div className="admin-order-filters"><span className="active">Toutes</span><span>En cours</span><span>Livrées</span></div>
          {orders.length === 0 ? <p className="admin-hint">Aucune commande pour le moment.</p> : <div className="admin-orders">{orders.map((order) => <article className="admin-order" key={order.id}>
            <div><strong>{order.full_name}</strong><p>N° {order.ticket_number || order.reference} · {order.phone}</p></div><small>{order.items.map((item) => `${item.product_name} × ${item.quantity}`).join(' · ')}</small>
            <div className="admin-order-total"><b>{Number(order.total).toFixed(2)} TND</b><select aria-label={`Livreur de ${order.ticket_number || order.reference}`} value={order.delivery_staff || ''} onChange={async (e) => { try { await updateOrder(order.id, { delivery_staff: e.target.value || null }); loadOrdersAndSettings() } catch { setAdminMessage('Impossible d’affecter ce livreur à la commande.') } }}><option value="">Choisir un livreur</option>{deliveryStaff.filter((staff) => staff.is_active).map((staff) => <option value={staff.id} key={staff.id}>{staff.first_name} {staff.last_name}</option>)}</select><select aria-label={`Statut de ${order.ticket_number || order.reference}`} value={order.status} onChange={(e) => changeOrderStatus(order, e.target.value)}><option value="in_progress">En cours</option><option value="taken_by_delivery" disabled={!order.delivery_staff}>Prise en charge</option><option value="delivered">Livrée</option></select></div>
          </article>)}</div>}
        </section>
      </div> : <div className="admin-dashboard">
        <div className="admin-page-title"><div><h1>Produits existants</h1><p>{filtered.length} produits · page {page} sur {pageCount}</p></div><button className="admin-add-product" onClick={() => { setEditing(null); formRef.current?.scrollIntoView({ behavior: 'smooth' }) }}>Ajouter un produit</button></div>
        <div ref={formRef}><ProductForm editing={editing} onDone={handleSaved} onCancel={() => setEditing(null)} /></div>
        <div className="admin-list">
          <div className="admin-list-head">
            <h2>{filtered.length}{filtered.length !== products.length ? ` / ${products.length}` : ''} produits</h2>
            {selectedProductIds.size > 0 && <button className="admin-del-selected" onClick={handleDeleteSelected}>Supprimer la sélection ({selectedProductIds.size})</button>}
          </div>
          {pageItems.length > 0 && <label className="admin-select-page"><input type="checkbox" checked={pageItems.every((product) => selectedProductIds.has(product.id))} onChange={(event) => setSelectedProductIds((current) => { const next = new Set(current); pageItems.forEach((product) => event.target.checked ? next.add(product.id) : next.delete(product.id)); return next })} /> Sélectionner cette page</label>}
          <SearchBar value={query} onChange={setQuery} />
          {pageItems.length === 0 ? (
            <p className="grid-message">Aucun produit trouvé.</p>
          ) : (
            <ProductCards
              products={pageItems}
              onEdit={handleEdit}
              onDelete={handleDelete}
              onAdjustStock={handleAdjustStock}
              selectedIds={selectedProductIds}
              onToggleSelect={toggleProductSelection}
            />
          )}
          <Pagination page={page} pageCount={pageCount} onChange={setPage} />
        </div>
      </div>}
    </div>
  )
}
