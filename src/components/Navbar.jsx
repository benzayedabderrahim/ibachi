import { useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { CATEGORIES } from '../config'
import logo from '../assets/ibachic-logo-horizontal-color.svg'
import LanguageSwitcher from './LanguageSwitcher'
import { useCart } from './CartContext'

export default function Navbar() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const close = () => setOpen(false)
  const { count } = useCart()
  const submitSearch = (event) => {
    event.preventDefault()
    const value = search.trim()
    navigate(value ? `/?q=${encodeURIComponent(value)}` : '/')
    close()
  }

  return (
    <header className={`navbar${pathname === '/checkout' ? ' navbar-checkout' : pathname === '/track' ? ' navbar-track' : ''}`}>
      <div className="store-promo">Livraison dans toute la Tunisie · <strong>Retour sous 7 jours</strong></div>
      {pathname === '/checkout' ? <div className="navbar-inner checkout-navbar-inner">
        <NavLink to="/" className="brand" onClick={close}><img src={logo} className="brand-logo" alt="IbaChic" /></NavLink>
        <span className="checkout-secure"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3M6 10h12v11H6z" /></svg>Commande sécurisée</span>
      </div> : pathname === '/track' ? <div className="navbar-inner track-navbar-inner">
        <NavLink to="/" className="brand" onClick={close}><img src={logo} className="brand-logo" alt="IbaChic" /></NavLink>
        <nav className="track-nav-links" aria-label="Navigation principale">
          <NavLink to="/" end>Accueil</NavLink>
          {CATEGORIES.map((cat) => <NavLink key={cat} to={`/${cat}`}>{t(`nav.${cat}`)}</NavLink>)}
          <NavLink to="/track" className="track-nav-active">{t('nav.track')}</NavLink>
        </nav>
      </div> : <div className="navbar-inner">
        <NavLink to="/" className="brand" onClick={close}>
          <img src={logo} className="brand-logo" alt="IbaChic" />
        </NavLink>

        <button
          className="nav-toggle"
          aria-label="Menu"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <span /><span /><span />
        </button>

        <nav className={`nav-links ${open ? 'open' : ''}`}>
          <NavLink to="/" end onClick={close}>{t('nav.home')}</NavLink>
          {CATEGORIES.map((cat) => (
            <NavLink key={cat} to={`/${cat}`} onClick={close}>
              {t(`nav.${cat}`)}
            </NavLink>
          ))}
          <NavLink to="/track" onClick={close}>{t('nav.track')}</NavLink>
          <form className="nav-search" role="search" onSubmit={submitSearch}>
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t('common.searchPlaceholder')} aria-label={t('common.searchPlaceholder')} />
            <button type="submit" aria-label={t('common.searchPlaceholder')}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.3" /><path d="m16 16 4.2 4.2" /></svg></button>
          </form>
          <NavLink to="/checkout" onClick={close} className="nav-cart" aria-label={`Panier, ${count} article${count === 1 ? '' : 's'}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12l-1 13H7L6 8Zm3 0V6a3 3 0 0 1 6 0v2" /></svg>
            <span className="sr-only">Panier</span>
            {count > 0 && <span className="nav-cart-count">{count}</span>}
          </NavLink>
          <LanguageSwitcher />
        </nav>
      </div>
      }
    </header>
  )
}
