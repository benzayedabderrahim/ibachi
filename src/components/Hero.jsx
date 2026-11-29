import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { fetchProducts } from '../api'

const HERO_CATEGORIES = ['women', 'men', 'accessories']

export default function Hero() {
  const { t, i18n } = useTranslation()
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

  const language = i18n.resolvedLanguage?.split('-')[0] || i18n.language?.split('-')[0]
  const headline = language === 'ar'
    ? <>أناقة <span>ترافقك أينما ذهبت</span></>
    : language === 'en'
      ? <>Elegance that <span>goes with you</span></>
      : <>L’élégance qui <span>vous accompagne</span></>

  return (
    <section className="hero">
      <div className="hero-inner">
        <div className="hero-content">
          <span className="hero-eyebrow"><i />Nouvelle collection</span>
          <h1>{headline}</h1>
          <p>{t('hero.subtitle')}</p>
          <div className="hero-actions">
            <Link to="/women" className="btn-primary">{t('hero.cta')} <span aria-hidden="true">→</span></Link>
          </div>
        </div>

        <div className="hero-gallery" aria-label="Collection IbaChic">
          {HERO_CATEGORIES.map((category) => (
            <div className={`hero-photo hero-photo-${category}`} key={category}>
              {photos[category] && <img src={photos[category]} alt={t(`categories.${category}.title`)} />}
              {!photos[category] && <span className="hero-photo-placeholder">[PHOTO {t(`categories.${category}.title`)}]</span>}
              <span>{t(`categories.${category}.title`)}</span>
            </div>
          ))}
        </div>
        <div className="hero-pagination" aria-hidden="true"><span className="active" /><span /><span /></div>
      </div>
    </section>
  )
}
