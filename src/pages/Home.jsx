import { useState } from 'react'
import { useTranslation } from 'react-i18next'

import Hero from '../components/Hero'
import CategoryTiles from '../components/CategoryTiles'
import ProductGrid from '../components/ProductGrid'
import SearchBar from '../components/SearchBar'
import Reveal from '../components/Reveal'
import { CATEGORIES } from '../config'

export default function Home() {
  const { t } = useTranslation()
  const [query, setQuery] = useState('')
  const [activeCategory, setActiveCategory] = useState('')

  return (
    <>
      <Hero />

      <div className="trust-strip">
        <div className="trust-strip-inner">
          <div className="trust-item"><span className="trust-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h11v11H3zM14 10h4l3 3v4h-7zM7 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM18 20a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z" /></svg></span><div><strong>{t('trust.delivery')}</strong><small>{t('trust.governorates')}</small></div></div>
          <div className="trust-item"><span className="trust-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 11.5a7.5 7.5 0 0 1-11.2 6.5L4 19l1.3-4.1A7.5 7.5 0 1 1 20 11.5Z" /></svg></span><div><strong>{t('trust.order')}</strong><small>{t('trust.simple')}</small></div></div>
          <div className="trust-item"><span className="trust-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 8 3v5c0 5-3.3 8.5-8 10-4.7-1.5-8-5-8-10V6l8-3Z" /><path d="m9 12 2 2 4-4" /></svg></span><div><strong>{t('trust.confidence')}</strong><small>{t('trust.customerCare')}</small></div></div>
        </div>
      </div>

      <Reveal>
        <section className="section home-category-section">
          <h2 className="section-title">{t('shopByCategory')}</h2>
          <CategoryTiles />
        </section>
      </Reveal>

      <Reveal>
        <section className="section home-products-section">
          <h2 className="section-title">{query.trim() ? t('searchResults') : t('featured')}</h2>
          <SearchBar value={query} onChange={setQuery} />
          <div className="home-category-filters" role="group" aria-label="Filtrer les produits par catégorie">
            <button type="button" className={!activeCategory ? 'active' : ''} onClick={() => setActiveCategory('')}>{t('common.all')}</button>
            {CATEGORIES.map((category) => <button type="button" key={category} className={activeCategory === category ? 'active' : ''} onClick={() => setActiveCategory(category)}>{t(`nav.${category}`)}</button>)}
          </div>
          <ProductGrid category={activeCategory || undefined} limit={activeCategory ? 4 : undefined} search={query} />
        </section>
      </Reveal>
    </>
  )
}
