import React from 'react'
import { useTranslation } from 'react-i18next'
import SectionHeader from './SectionHeader'
import ProductItem from './ProductItem'
import { getProductBadge } from '../utils/productBadges'

export const ProductCardSkeleton = () => (
  <div>
    <div className='aspect-[3/4] w-full bg-line animate-pulse' />
    <div className='mt-3 h-3 w-3/4 bg-line animate-pulse' />
    <div className='mt-2 h-3 w-1/4 bg-line animate-pulse' />
  </div>
)

/**
 * Shared shell for the homepage product rails (LATEST COLLECTIONS, BEST SELLERS).
 * Owns the header, the grid and the loading/empty states.
 */
const ProductSection = ({
  text1,
  text2,
  description,
  products = [],
  count = 4,
  href = '/collection',
  linkLabel,
  loading = false,
}) => {
  const { t } = useTranslation()
  // Nothing to show once loading has settled — don't render an empty section.
  if (!loading && products.length === 0) return null

  return (
    <section className='py-12 sm:py-16'>
      <SectionHeader text1={text1} text2={text2} description={description} href={href} linkLabel={linkLabel} />

      <div className='mt-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 sm:gap-x-6 gap-y-10'>
        {loading
          ? Array.from({ length: count }).map((_, index) => (
              <ProductCardSkeleton key={index} />
            ))
          : products.map((item, index) => (
              <ProductItem
                key={item._id ?? index}
                id={item._id}
                image={item.image}
                name={item.name}
                price={item.price}
                sizes={item.sizes}
                priority={index < 4}
                badge={getProductBadge(item, t)}
              />
            ))}
      </div>
    </section>
  )
}

export default ProductSection
