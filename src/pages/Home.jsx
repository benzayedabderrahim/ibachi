import { useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import Hero from '../components/Hero'
import CategoryTiles from '../components/CategoryTiles'
import ProductGrid from '../components/ProductGrid'
import Reveal from '../components/Reveal'

export default function Home() {
  const { t } = useTranslation()
  const [searchParams] = useSearchParams()
  const query = searchParams.get('q') || ''

  return (
    <>
      <Hero />

      <Reveal>
        <section className="section home-category-section">
          <span className="home-section-kicker">Nos catégories</span>
          <h2 className="section-title">Explorez nos univers</h2>
          <CategoryTiles />
        </section>
      </Reveal>

      <Reveal>
        <section className="section home-products-section">
          <span className="home-section-kicker">Catalogue</span>
          <h2 className="section-title">{query.trim() ? t('searchResults') : 'Tous les produits'}</h2>
          <ProductGrid search={query} />
        </section>
      </Reveal>
    </>
  )
}
