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
  deleteDeliveryStaff,
  getToken,
  updateProduct,
  updateOrder,
  updateDeliveryStaff,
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
  const [imagePreview, setImagePreview] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState(null)

  useEffect(() => {
    setForm(formFrom(editing))
    setImageFile(null)
    setMessage(null)
  }, [editing])

  useEffect(() => {
    if (!imageFile) { setImagePreview(''); return undefined }
    const previewUrl = URL.createObjectURL(imageFile)
    setImagePreview(previewUrl)
    return () => URL.revokeObjectURL(previewUrl)
  }, [imageFile])

  const chooseImage = (file) => {
    if (!file) { setImageFile(null); return }
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      setMessage({ type: 'err', text: 'Choisissez une image PNG ou JPG.' })
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setMessage({ type: 'err', text: 'L’image doit faire 5 Mo maximum.' })
      return
    }
    setImageFile(file)
    setMessage(null)
  }

  const cancelForm = () => {
    setForm(formFrom(null))
    setImageFile(null)
    setMessage(null)
    onCancel?.()
  }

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
    <form className="admin-form admin-product-form-card" onSubmit={submit}>
      <div className="admin-form-head">
        <h2>{isEdit ? `Modifier — ${editing.mat}` : 'Ajouter un produit'}</h2>
      </div>
      {!isEdit && (
        <p className="admin-hint">
          La référence (matricule) est générée automatiquement à partir de la catégorie et du nom.
        </p>
      )}
      <div className="admin-product-edit-grid">
        <div className="admin-product-fields">
          <label className="admin-product-name-field">Nom *<input value={form.name} onChange={update('name')} placeholder="Ex. Sac bandoulière beige" required /></label>
          <div className="admin-product-two-fields">
            <label>Catégorie *<select value={form.category} onChange={update('category')}>{CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}</select></label>
            <label>Prix (TND) *<input type="number" step="0.01" min="0" value={form.price} onChange={update('price')} placeholder="0.00" required /></label>
          </div>
          <div className="admin-product-two-fields admin-product-stock-row">
            <label>Stock<input type="number" min="0" value={form.stock} onChange={update('stock')} placeholder="0" /></label>
            <label className="admin-availability"><span><b>Disponible</b><small>Visible dans la boutique</small></span><input type="checkbox" checked={form.dispo} onChange={update('dispo')} /></label>
          </div>
          <label className="admin-product-description">Description<textarea rows="5" value={form.description} onChange={update('description')} placeholder="Matière, tailles, entretien..." /></label>
        </div>
        <div className="admin-product-image-column">
          <span className="admin-upload-label">Image</span>
          <label className="admin-upload-drop" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); chooseImage(event.dataTransfer.files[0]) }}>
            {imagePreview || (isEdit && editing.image) ? <img className="admin-upload-preview" src={imagePreview || editing.image} alt="Aperçu du produit" /> : <span className="admin-upload-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V4m0 0L7 9m5-5 5 5M4 15v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4" /></svg></span>}
            <strong>{imageFile ? imageFile.name : (isEdit && editing.image ? 'Changer la photo' : 'Glissez une image ici')}</strong>
            <small>PNG ou JPG, 5 Mo max</small>
            <span className="admin-upload-button">Parcourir...
              <input key={editing?.id || 'new'} type="file" accept="image/png,image/jpeg" onChange={(event) => chooseImage(event.target.files[0])} />
            </span>
          </label>
          <div className="admin-reference-panel"><span>Référence générée</span><small>Créée automatiquement à partir de la catégorie et du nom.</small></div>
        </div>
      </div>
      {message && <p className={message.type === 'ok' ? 'admin-ok' : 'admin-error'}>{message.text}</p>}
      <div className="admin-form-actions">
        <button type="button" className="admin-cancel" onClick={cancelForm}>Annuler</button>
        <button type="submit" className="admin-product-submit" disabled={busy}>{busy ? 'Enregistrement...' : isEdit ? 'Enregistrer les modifications' : 'Ajouter le produit'}</button>
      </div>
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

function AdminIcon({ name, size = 18 }) {
  const paths = {
    orders: <><rect x="4" y="4" width="16" height="17" rx="2" /><path d="M8 2v4M16 2v4M8 11h8M8 15h5" /></>,
    products: <><path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Z" /><path d="m4.3 7.7 7.7 4.5 7.7-4.5M12 12.2V21" /></>,
    staff: <><rect x="3" y="6" width="13" height="12" rx="1" /><path d="M16 10h3l2 3v5h-5M7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM18 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" /></>,
    trash: <><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m4 4v5m4-5v5" /></>,
    search: <><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4.2 4.2" /></>,
    logout: <><path d="M10 17l5-5-5-5M15 12H3" /><path d="M12 3h7a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-7" /></>,
    edit: <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>,
    calendar: <><rect x="3" y="4" width="18" height="17" rx="2" /><path d="M16 2v4M8 2v4M3 9h18" /></>,
    clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
    check: <path d="m5 12 4 4L19 6" />,
    card: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="M3 10h18" /></>,
  }
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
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
  const [staffSearch, setStaffSearch] = useState('')
  const [staffForm, setStaffForm] = useState({ first_name: '', last_name: '', phone: '', password: '' })
  const [editingStaff, setEditingStaff] = useState(null)
  const [staffEditForm, setStaffEditForm] = useState({ first_name: '', last_name: '', phone: '', password: '', is_active: true })
  const [staffBusy, setStaffBusy] = useState(false)
  const [showStaffPassword, setShowStaffPassword] = useState(false)
  const [showEditStaffPassword, setShowEditStaffPassword] = useState(false)
  const [deliveryFee, setDeliveryFee] = useState('')
  const [adminMessage, setAdminMessage] = useState('')
  const [activeTab, setActiveTab] = useState('orders')
  const [orderFilter, setOrderFilter] = useState('all')
  const [orderSearch, setOrderSearch] = useState('')
  const formRef = useRef(null)

  useEffect(() => {
    if (!editingStaff) return undefined
    const closeOnEscape = (event) => { if (event.key === 'Escape' && !staffBusy) setEditingStaff(null) }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [editingStaff, staffBusy])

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
    return fetchDeliveryStaff().then(setDeliveryStaff).catch(() => setDeliveryStaff([]))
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

  const visibleOrders = useMemo(() => {
    const activeOrders = orders.filter((order) => order.status !== 'D')
    const byStatus = activeOrders.filter((order) => {
      if (orderFilter === 'progress') return order.status === 'in_progress' || order.status === 'taken_by_delivery'
      if (orderFilter === 'delivered') return order.status === 'delivered'
      return true
    })
    const term = orderSearch.trim().toLowerCase()
    if (!term) return byStatus
    return byStatus.filter((order) => [
      order.ticket_number,
      order.reference,
      order.full_name,
      order.phone,
      order.address,
      order.city,
      ...(order.items || []).map((item) => item.product_name),
    ].filter(Boolean).some((value) => String(value).toLowerCase().includes(term)))
  }, [orders, orderFilter, orderSearch])

  const visibleDeliveryStaff = useMemo(() => {
    const term = staffSearch.trim().toLowerCase()
    if (!term) return deliveryStaff
    return deliveryStaff.filter((staff) => [staff.first_name, staff.last_name, staff.phone].filter(Boolean).some((value) => String(value).toLowerCase().includes(term)))
  }, [deliveryStaff, staffSearch])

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

  const openStaffEditor = (staff) => {
    setEditingStaff(staff)
    setStaffEditForm({ first_name: staff.first_name || '', last_name: staff.last_name || '', phone: String(staff.phone || '').replace(/\D/g, '').slice(-8), password: '', is_active: Boolean(staff.is_active) })
    setShowEditStaffPassword(false)
    setAdminMessage('')
  }

  const saveDeliveryStaff = async (event) => {
    event.preventDefault()
    if (staffEditForm.password && staffEditForm.password.length < 8) {
      setAdminMessage('Le nouveau mot de passe doit contenir au moins 8 caractères.')
      return
    }
    setStaffBusy(true)
    setAdminMessage('')
    const payload = { ...staffEditForm, phone: staffEditForm.phone.replace(/\D/g, '') }
    if (!payload.password) delete payload.password
    try {
      await updateDeliveryStaff(editingStaff.id, payload)
      setEditingStaff(null)
      await loadDeliveryStaff()
    } catch (error) {
      const data = error?.response?.data
      setAdminMessage(data?.detail || (data && typeof data === 'object' ? Object.values(data).flat().join(' ') : 'Impossible de modifier ce compte livreur.'))
    } finally {
      setStaffBusy(false)
    }
  }

  const removeDeliveryStaff = async (staff = editingStaff) => {
    if (!staff || !window.confirm(`Supprimer le compte de ${staff.first_name} ${staff.last_name} ?`)) return
    setStaffBusy(true)
    setAdminMessage('')
    try {
      await deleteDeliveryStaff(staff.id)
      setEditingStaff(null)
      await loadDeliveryStaff()
    } catch {
      setAdminMessage('Impossible de supprimer ce compte. Il est peut-être associé à des livraisons.')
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

  const activeOrders = orders.filter((order) => order.status !== 'D')
  const progressCount = activeOrders.filter((order) => order.status === 'in_progress' || order.status === 'taken_by_delivery').length
  const deliveredOrders = activeOrders.filter((order) => order.status === 'delivered')
  const collectedTotal = deliveredOrders.reduce((sum, order) => sum + Number(order.total || 0), 0)
  const filteredTotal = visibleOrders.reduce((sum, order) => sum + Number(order.total || 0), 0)
  const statusLabel = (status) => ({ in_progress: 'En cours', taken_by_delivery: 'Prise en charge', delivered: 'Livrée' }[status] || status)

  return (
    <div className="admin-app-shell">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-brand"><span><b>Iba</b>Chic</span><small>GESTION</small></div>
        <nav className="admin-sidebar-nav" aria-label="Navigation administration">
          <button className={activeTab === 'orders' ? 'active' : ''} onClick={() => setActiveTab('orders')}><AdminIcon name="orders" /><span>Commandes</span></button>
          <button className={activeTab === 'products' ? 'active' : ''} onClick={() => setActiveTab('products')}><AdminIcon name="products" /><span>Produits</span></button>
          <button className={activeTab === 'delivery-staff' ? 'active' : ''} onClick={() => setActiveTab('delivery-staff')}><AdminIcon name="staff" /><span>Livreurs</span></button>
        </nav>
        <div className="admin-sidebar-account"><span className="admin-account-avatar">A</span><span><b>Admin</b><small>Boutique IbaChic</small></span></div>
      </aside>
      <div className="admin-main-column">
        <header className="admin-topbar">
          <label className="admin-global-search"><AdminIcon name="search" /><input value={activeTab === 'products' ? query : activeTab === 'delivery-staff' ? staffSearch : orderSearch} onChange={(event) => activeTab === 'products' ? setQuery(event.target.value) : activeTab === 'delivery-staff' ? setStaffSearch(event.target.value) : setOrderSearch(event.target.value)} placeholder={activeTab === 'products' ? 'Rechercher un produit...' : activeTab === 'delivery-staff' ? 'Rechercher un livreur...' : 'Rechercher une commande, un client...'} aria-label="Rechercher" /></label>
          <div className="admin-topbar-actions">
            <button className={`admin-trash-link${activeTab === 'trash' ? ' active' : ''}`} title="Corbeille" aria-label="Ouvrir la corbeille" onClick={() => setActiveTab('trash')}><AdminIcon name="trash" />{orders.filter((order) => order.status === 'D').length > 0 && <span>{orders.filter((order) => order.status === 'D').length}</span>}</button>
            <button className="admin-logout" onClick={logout}><AdminIcon name="logout" /><span>Déconnexion</span></button>
          </div>
        </header>
        <main className="admin-workspace">
      {activeTab === 'delivery-staff' ? <div className="admin-dashboard">
        <div className="admin-page-title"><div><h1>Comptes livreurs</h1><p>Créez les accès à l’application de livraison. Seuls les nom, téléphone, adresse et total sont visibles.</p></div></div>
        <section className="admin-fee-panel delivery-staff-panel">
          <h2>Nouveau livreur</h2>
          <form className="delivery-staff-form" onSubmit={addDeliveryStaff}>
            <label>Prénom<input required value={staffForm.first_name} onChange={(e) => setStaffForm((s) => ({ ...s, first_name: e.target.value }))} autoComplete="given-name" /></label>
            <label>Nom<input required value={staffForm.last_name} onChange={(e) => setStaffForm((s) => ({ ...s, last_name: e.target.value }))} autoComplete="family-name" /></label>
            <label>Téléphone tunisien<span className="delivery-phone-field"><b>+216</b><input required inputMode="numeric" pattern="[0-9]{8}" maxLength={8} placeholder="20 000 000" value={staffForm.phone} onChange={(e) => setStaffForm((s) => ({ ...s, phone: e.target.value.replace(/\D/g, '').slice(0, 8) }))} autoComplete="tel-national" /></span></label>
            <label>Mot de passe<div className="delivery-password-field"><input required minLength={8} type={showStaffPassword ? 'text' : 'password'} value={staffForm.password} onChange={(e) => setStaffForm((s) => ({ ...s, password: e.target.value }))} autoComplete="new-password" /><button type="button" onClick={() => setShowStaffPassword((visible) => !visible)} aria-label={showStaffPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} title={showStaffPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}>{showStaffPassword ? 'Masquer' : 'Afficher'}</button></div></label>
            <button className="delivery-create-button" type="submit" disabled={staffBusy}>{staffBusy ? 'Création…' : 'Créer le compte'}</button>
          </form>
          {adminMessage && <p className="admin-hint">{adminMessage}</p>}
        </section>
        <section className="admin-orders-panel delivery-staff-list">
          <div className="delivery-staff-list-heading"><h2>Équipe de livraison</h2><span>{deliveryStaff.length} livreur{deliveryStaff.length === 1 ? '' : 's'} · {deliveryStaff.filter((staff) => staff.is_active).length} actif{deliveryStaff.filter((staff) => staff.is_active).length === 1 ? '' : 's'}</span></div>
          {visibleDeliveryStaff.length === 0 ? <p className="admin-hint">{staffSearch ? 'Aucun livreur ne correspond à cette recherche.' : 'Aucun compte livreur. Créez le premier compte ci-dessus.'}</p> : <div className="delivery-staff-table-wrap"><table className="delivery-staff-table"><thead><tr><th>Livreur</th><th>Téléphone</th><th>Statut</th><th>Actions</th></tr></thead><tbody>{visibleDeliveryStaff.map((staff) => {
            const initials = `${staff.first_name?.[0] || ''}${staff.last_name?.[0] || ''}`.toUpperCase() || 'L'
            return <tr key={staff.id}><td><div className="delivery-staff-person"><span>{initials}</span><b>{staff.first_name} {staff.last_name}</b></div></td><td>+216 {staff.phone}</td><td><span className={`delivery-staff-status${staff.is_active ? ' active' : ''}`}>{staff.is_active ? 'Actif' : 'Inactif'}</span></td><td><div className="delivery-staff-actions"><button type="button" className="delivery-staff-edit" onClick={() => openStaffEditor(staff)}><AdminIcon name="edit" size={15} />Modifier</button><button type="button" className="delivery-staff-delete" aria-label={`Supprimer ${staff.first_name} ${staff.last_name}`} title="Supprimer" onClick={() => removeDeliveryStaff(staff)}><AdminIcon name="trash" size={15} /></button></div></td></tr>
          })}</tbody></table></div>}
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
        <div className="admin-stats"><article><span>Commandes</span><i><AdminIcon name="calendar" /></i><strong>{activeOrders.length}</strong></article><article><span>En cours</span><i><AdminIcon name="clock" /></i><strong>{progressCount}</strong></article><article><span>Livrées</span><i><AdminIcon name="check" /></i><strong>{deliveredOrders.length}</strong></article><article className="highlight"><span>Total encaissé</span><i><AdminIcon name="card" /></i><strong>{collectedTotal.toFixed(0)} <em>TND</em></strong></article></div>
        <section className="admin-fee-panel">
          <form className="admin-delivery-form" onSubmit={saveDeliveryFee}>
            <label>Frais de livraison<div className="admin-fee-input"><input type="number" min="0" step="0.01" required value={deliveryFee} onChange={(e) => setDeliveryFee(e.target.value)} /><span>TND</span></div></label>
            <button type="submit">Enregistrer les frais</button>
          </form>
          <p className="admin-fee-note">Appliqués à toutes les nouvelles commandes.</p>
          {adminMessage && <p className="admin-hint">{adminMessage}</p>}
        </section>
        <section className="admin-orders-panel admin-table-panel">
          <div className="admin-table-toolbar"><h2>Toutes les commandes</h2><div className="admin-order-filters"><button className={orderFilter === 'all' ? 'active' : ''} onClick={() => setOrderFilter('all')}>Toutes · {activeOrders.length}</button><button className={orderFilter === 'progress' ? 'active' : ''} onClick={() => setOrderFilter('progress')}>En cours · {progressCount}</button><button className={orderFilter === 'delivered' ? 'active' : ''} onClick={() => setOrderFilter('delivered')}>Livrées · {deliveredOrders.length}</button></div></div>
          <div className="admin-table-scroll"><table className="admin-orders-table"><thead><tr><th>Client</th><th>Articles</th><th>Livreur</th><th>Statut</th><th>Montant</th><th><span className="sr-only">Actions</span></th></tr></thead><tbody>
            {visibleOrders.map((order) => {
              const items = order.items || []
              const clientName = order.full_name || 'Client'
              const initials = clientName.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join('').toUpperCase()
              const ticket = order.ticket_number || order.reference || order.id
              const address = [order.address, order.city, order.postal_code].filter(Boolean).join(', ')
              return <tr key={order.id}>
                <td><div className="admin-client-cell"><span className="admin-client-avatar">{initials || 'C'}</span><span><b>{clientName}</b><small>{order.phone}</small>{address && <small>{address}</small>}</span></div></td>
                <td><div className="admin-items-cell"><small>#{ticket}</small>{items.slice(0, 2).map((item, index) => <span className="admin-item-chip" key={item.id || `${item.product_name}-${index}`}>{item.product_name} × {item.quantity}</span>)}{items.length > 2 && <span className="admin-item-more">+{items.length - 2} articles</span>}</div></td>
                <td><select className="admin-table-select" aria-label={`Livreur de ${ticket}`} value={order.delivery_staff || ''} onChange={async (event) => { try { await updateOrder(order.id, { delivery_staff: event.target.value || null }); loadOrdersAndSettings() } catch { setAdminMessage('Impossible d’affecter ce livreur à la commande.') } }}><option value="">Choisir un livreur</option>{deliveryStaff.filter((staff) => staff.is_active).map((staff) => <option value={staff.id} key={staff.id}>{staff.first_name} {staff.last_name}</option>)}</select></td>
                <td><div className="admin-status-cell">{order.status === 'delivered' ? <span className="admin-status-pill status-delivered">Livrée</span> : <><select className="admin-table-select" aria-label={`Statut de ${ticket}`} value={order.status} onChange={(event) => changeOrderStatus(order, event.target.value)}><option value="in_progress">En cours</option><option value="taken_by_delivery" disabled={!order.delivery_staff}>Prise en charge</option><option value="delivered">Livrée</option></select><span className={`admin-status-pill status-${order.status}`}>{statusLabel(order.status)}</span></>}</div></td>
                <td className="admin-amount-cell">{Number(order.total || 0).toFixed(2)} TND</td>
                <td><button className="admin-order-trash" title="Déplacer vers la corbeille" aria-label={`Supprimer la commande ${ticket}`} onClick={() => moveOrderToTrash(order)}><AdminIcon name="trash" size={16} /></button></td>
              </tr>
            })}
            {visibleOrders.length === 0 && <tr><td colSpan="6" className="admin-table-empty">{orderSearch ? 'Aucun résultat pour cette recherche.' : 'Aucune commande pour le moment.'}</td></tr>}
          </tbody></table></div>
          <footer className="admin-table-footer"><span>{visibleOrders.length} commande{visibleOrders.length === 1 ? '' : 's'}</span><span>Total : <b>{filteredTotal.toFixed(2)} TND</b></span></footer>
        </section>
      </div> : <div className="admin-dashboard">
        <div className="admin-page-title"><div><h1>Produits</h1><p>{filtered.length} produits · page {page} sur {pageCount}</p></div><button className="admin-add-product" onClick={() => { setEditing(null); formRef.current?.scrollIntoView({ behavior: 'smooth' }) }}>+ Ajouter un produit</button></div>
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
      {editingStaff && <div className="delivery-edit-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !staffBusy) setEditingStaff(null) }}>
        <section className="delivery-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="delivery-edit-title">
          <header className="delivery-edit-heading"><span className="delivery-edit-avatar">{`${editingStaff.first_name?.[0] || ''}${editingStaff.last_name?.[0] || ''}`.toUpperCase()}</span><div><h2 id="delivery-edit-title">Modifier le livreur</h2><p>{editingStaff.first_name} {editingStaff.last_name}</p></div><button type="button" className="delivery-edit-close" aria-label="Fermer" onClick={() => setEditingStaff(null)}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg></button></header>
          <form onSubmit={saveDeliveryStaff}>
            <div className="delivery-edit-fields">
              <label>Prénom<input autoFocus required value={staffEditForm.first_name} onChange={(event) => setStaffEditForm((current) => ({ ...current, first_name: event.target.value }))} /></label>
              <label>Nom<input required value={staffEditForm.last_name} onChange={(event) => setStaffEditForm((current) => ({ ...current, last_name: event.target.value }))} /></label>
              <label className="delivery-edit-phone-label">Téléphone tunisien<span className="delivery-phone-field"><b>+216</b><input required inputMode="numeric" pattern="[0-9]{8}" maxLength={8} value={staffEditForm.phone} onChange={(event) => setStaffEditForm((current) => ({ ...current, phone: event.target.value.replace(/\D/g, '').slice(0, 8) }))} /></span></label>
              <label className="delivery-edit-password-label">Nouveau mot de passe<span className="delivery-password-field"><input type={showEditStaffPassword ? 'text' : 'password'} minLength={8} placeholder="Laisser vide pour conserver" value={staffEditForm.password} onChange={(event) => setStaffEditForm((current) => ({ ...current, password: event.target.value }))} autoComplete="new-password" /><button type="button" onClick={() => setShowEditStaffPassword((visible) => !visible)}>{showEditStaffPassword ? 'Masquer' : 'Afficher'}</button></span></label>
            </div>
            <label className="delivery-active-toggle"><span><b>Compte actif</b><small>Le livreur peut se connecter à l’application.</small></span><input type="checkbox" checked={staffEditForm.is_active} onChange={(event) => setStaffEditForm((current) => ({ ...current, is_active: event.target.checked }))} /></label>
            {adminMessage && <p className="delivery-edit-message" role="alert">{adminMessage}</p>}
            <footer className="delivery-edit-actions"><button type="button" className="delivery-edit-remove" onClick={() => removeDeliveryStaff()} disabled={staffBusy}>Supprimer le livreur</button><span /><button type="button" className="delivery-edit-cancel" onClick={() => setEditingStaff(null)} disabled={staffBusy}>Annuler</button><button type="submit" className="delivery-edit-save" disabled={staffBusy}>{staffBusy ? 'Enregistrement…' : 'Enregistrer'}</button></footer>
          </form>
        </section>
      </div>}
        </main>
      </div>
    </div>
  )
}
