import React, { useContext } from 'react'
import { useTranslation } from 'react-i18next'
import { ShopContext } from '../context/ShopContext'
import ProductSection from './ProductSection'
import SaleCountdown from './SaleCountdown'
import { SALE_SLUG } from '../utils/sale'

const MAX_PRODUCTS = 8

/**
 * Homepage rail for the running sale. Renders nothing unless the backend says
 * a sale is live, so before it starts and after an admin ends it the homepage
 * is exactly as it was.
 *
 * Capped like the other rails; "View all" opens /collection/sale with the rest.
 */
const SaleSection = () => {
  const { t } = useTranslation('home')
  const { products, productsLoaded, sale } = useContext(ShopContext)

  if (!sale?.active) return null

  return (
    <ProductSection
      text1={t('sections.sale.text1')}
      text2={t('sections.sale.text2', { percent: sale.percentOff })}
      description={<SaleCountdown />}
      products={products.filter((product) => sale.productIds.has(product._id)).slice(0, MAX_PRODUCTS)}
      count={4}
      href={`/collection/${SALE_SLUG}`}
      loading={!productsLoaded}
    />
  )
}

export default SaleSection
