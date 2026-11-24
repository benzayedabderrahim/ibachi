import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import { useNavigate } from 'react-router-dom'
import { useCart } from './CartContext'
import Lightbox from './Lightbox'

export default function ProductCard({ product }) {
  const { t } = useTranslation()
  const [zoomed, setZoomed] = useState(false)
  const navigate = useNavigate()
  const { add } = useCart()

  const price = Number(product.price).toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })

  const inStock = product.dispo && (product.stock || 0) > 0
  const stockBadge = (
    <span className={`card-badge ${inStock ? 'in-stock' : 'out-stock'}`}>
      <span className="badge-dot" aria-hidden="true" />
      {t(inStock ? 'product.inStock' : 'product.outOfStock')}
    </span>
  )

  return (
    <article className="card">
      {product.image ? (
        <button
          type="button"
          className="card-media clickable"
          onClick={() => setZoomed(true)}
          aria-label={product.name}
        >
          <img src={product.image} alt={product.name} loading="lazy" />
          <span className="card-zoom" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20">
              <path
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                d="M10 4a6 6 0 100 12 6 6 0 000-12zm4.5 10.5L20 20M10 7v6M7 10h6"
              />
            </svg>
          </span>
          {stockBadge}
        </button>
      ) : (
        <div className={`card-media card-media-placeholder card-media-${product.category}`}>
          <span>Photo produit</span>
          {stockBadge}
        </div>
      )}

      {zoomed && (
        <Lightbox
          src={product.image}
          alt={product.name}
          caption={product.name}
          onClose={() => setZoomed(false)}
        />
      )}

      <div className="card-body">
        <span className="card-ref">{t('product.reference')} {product.mat}</span>
        <h3 className="card-title">{product.name}</h3>
        {product.description && <p className="card-desc">{product.description}</p>}

        <div className="card-footer">
          <span className="card-price">
            {price} <small>{t('product.currency')}</small>
          </span>
          <div className="card-cart-actions">
            <button className={`btn-order${inStock ? '' : ' muted'}`} type="button" disabled={!inStock} onClick={() => { add(product); navigate('/checkout') }}>
              Commander
            </button>
            <button className="btn-add-cart" type="button" disabled={!inStock} onClick={() => add(product)}>
              Ajouter au panier
            </button>
          </div>
        </div>
      </div>
    </article>
  )
}
