import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'

import { fetchProducts } from '../api'
import { CATEGORIES } from '../config'

function CategoryTile({ category, images, index, title, tileKey = category }) {
  const { t } = useTranslation()
  const [active, setActive] = useState(0)

  useEffect(() => {
    if (images.length <= 1) return undefined
    // Stagger each tile so they don't all change at the same instant.
    let interval
    const startDelay = setTimeout(() => {
      interval = setInterval(() => {
        setActive((a) => (a + 1) % images.length)
      }, 3500)
    }, index * 900)
    return () => {
      clearTimeout(startDelay)
      clearInterval(interval)
    }
  }, [images.length, index])

  return (
    <Link to={`/${category}`} aria-label={title || t(`categories.${category}.title`)} className={`category-tile tile-${tileKey}`}>
      <div className="tile-slides">
        {images.map((src, i) => (
          <div
            key={src}
            className={`tile-slide ${i === active ? 'active' : ''}`}
            style={{ backgroundImage: `url(${src})` }}
          />
        ))}
      </div>
      {images.length === 0 && <span className="tile-photo-placeholder">[PHOTO {t(`categories.${category}.title`)}]</span>}
      <div className="tile-shade" />
      <div className="tile-overlay">
        <h3>{title || t(`categories.${category}.title`)}</h3>
        <p>{t(`categories.${category}.desc`)}</p>
        <span className="tile-cta">{t('categories.explore')} →</span>
      </div>
    </Link>
  )
}

export default function CategoryTiles() {
  const [byCategory, setByCategory] = useState({})

  useEffect(() => {
    fetchProducts()
      .then((products) => {
        const map = {}
        for (const p of products) {
          if (!p.image) continue
          if (!map[p.category]) map[p.category] = []
          map[p.category].push(p.image)
        }
        setByCategory(map)
      })
      .catch(() => setByCategory({}))
  }, [])

  const tiles = [
    ...CATEGORIES.map((category) => ({ key: category, category })),
    { key: 'watches', category: 'accessories', title: 'Montres' },
    { key: 'bags', category: 'accessories', title: 'Sacs' },
  ]

  return (
    <div className="category-tiles">
      {tiles.map((tile, i) => (
        <CategoryTile key={tile.key} category={tile.category} title={tile.title} tileKey={tile.key} images={byCategory[tile.category] || []} index={i} />
      ))}
    </div>
  )
}
