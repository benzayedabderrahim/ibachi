import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { fetchProducts, buildWhatsappLink } from '../api'

const HERO_CATEGORIES = ['women', 'men', 'accessories']

export default function Hero() {
  const { t } = useTranslation()
  const [photos, setPhotos] = useState({})

  useEffect(() => {
    let active = true
    fetchProducts()
      .then((products) => {
        if (!active) return
        const picks = {}
        for (const product of products) {
          if (product.image && HERO_CATEGORIES.includes(product.category) && !picks[product.category]) {
            picks[product.category] = product.image
          }
        }
        setPhotos(picks)
      })
      .catch(() => {})
    return () => { active = false }
  }, [])

  const title = t('hero.title')
  const hasBrandEnd = title.endsWith('IbaChic')

  return (
    <section className="hero">
      <div className="hero-inner">
        <div className="hero-content">
          <span className="hero-eyebrow">IbaChic · {t('hero.eyebrow')}</span>
          <h1>{hasBrandEnd ? <>{title.replace(/\s*IbaChic$/, '')}<span>IbaChic</span></> : title}</h1>
          <p>{t('hero.subtitle')}</p>
          <div className="hero-actions">
            <Link to="/women" className="btn-primary">{t('hero.cta')}</Link>
            <a className="btn-hero-secondary" href={buildWhatsappLink(t('footer.order'))} target="_blank" rel="noopener noreferrer">
              {t('footer.order')}
            </a>
          </div>
        </div>

        <div className="hero-gallery" aria-label="Collection IbaChic">
          {HERO_CATEGORIES.map((category) => (
            <div className={`hero-photo hero-photo-${category}`} key={category}>
              {photos[category] && <img src={photos[category]} alt={t(`categories.${category}.title`)} />}
              <span>{t(`categories.${category}.title`)}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
