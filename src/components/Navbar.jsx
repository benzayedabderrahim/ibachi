import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { CATEGORIES } from '../config'
import logo from '../assets/ibachic-logo-horizontal-color.svg'
import LanguageSwitcher from './LanguageSwitcher'
import { useCart } from './CartContext'

export default function Navbar() {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const close = () => setOpen(false)
  const { count } = useCart()

  return (
    <header className="navbar">
      <div className="navbar-inner">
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
          <NavLink to="/checkout" onClick={close} className="nav-cart" aria-label={`Panier, ${count} article${count === 1 ? '' : 's'}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 8h12l-1 13H7L6 8Zm3 0V6a3 3 0 0 1 6 0v2" /></svg>
            <span className="sr-only">Panier</span>
            {count > 0 && <span className="nav-cart-count">{count}</span>}
          </NavLink>
          <LanguageSwitcher />
        </nav>
      </div>
    </header>
  )
}
