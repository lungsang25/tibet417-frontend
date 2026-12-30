import React, { useContext, useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { ShopContext } from '../context/ShopContext'
import { LocalizedLink as Link } from '../hooks/useLocalizedNavigation'
import { getThumbnail } from '../utils/imageUtils'
import PriceTag from './PriceTag'

/**
 * Confirmation shown after something is added to the cart: a card under the
 * header on larger screens, a bottom sheet on phones. It says exactly what was
 * added and stays until dismissed, but never blocks the page behind it.
 */
const AddedToCart = () => {
  const { t } = useTranslation('common')
  const { pathname } = useLocation()
  const { products, currency, getPriceInfo, addedItem, hideAddedToCart } = useContext(ShopContext)

  useEffect(() => {
    hideAddedToCart()
  }, [pathname])

  useEffect(() => {
    if (!addedItem) return undefined
    const onKeyDown = (event) => {
      if (event.key === 'Escape') hideAddedToCart()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [addedItem])

  const product = addedItem && products.find((item) => item._id === addedItem.productId)
  const priceInfo = product && getPriceInfo(product._id, product.price)

  return (
    // The live region stays mounted: screen readers only announce content that
    // is inserted into a region they already know about. z-[60] keeps it above
    // Modal, since quick add also works inside LookModal.
    <div role='status' className='fixed inset-x-0 bottom-0 z-[60] sm:bottom-auto sm:left-auto sm:right-6 sm:top-28 sm:w-[380px]'>
      {product && (
        // Keyed per add, so adding again replays the entrance.
        <div
          key={addedItem.addedAt}
          className='animate-fade-up border-t border-line bg-paper p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-ink shadow-modal sm:border sm:pb-5'
        >
          <div className='flex items-center gap-2.5'>
            <span className='flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-green-700 text-white' aria-hidden='true'>
              <svg className='h-3.5 w-3.5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='3' strokeLinecap='round' strokeLinejoin='round'>
                <path d='m5 12 5 5L20 7' />
              </svg>
            </span>
            <p className='flex-1 font-medium'>{t('actions.addedToCart')}</p>
            <button type='button' onClick={hideAddedToCart} aria-label={t('addedToCart.close')} className='-m-2.5 p-2.5 text-stone transition-colors hover:text-ink'>
              <svg className='h-5 w-5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='1.75' strokeLinecap='round' aria-hidden='true'>
                <path d='M18 6 6 18M6 6l12 12' />
              </svg>
            </button>
          </div>

          <div className='mt-4 flex gap-4'>
            <img src={getThumbnail(product.image[0])} alt='' className='h-24 w-[72px] shrink-0 bg-line object-cover' />
            <div className='min-w-0 text-sm'>
              <p className='line-clamp-2 text-base'>{product.name}</p>
              <p className='mt-1 text-ink/70'>{t('addedToCart.details', { size: addedItem.size, quantity: addedItem.quantity })}</p>
              <p className='mt-1 font-medium'>
                <PriceTag currency={currency} price={priceInfo.price} originalPrice={priceInfo.originalPrice} space />
              </p>
            </div>
          </div>

          <div className='mt-5 grid grid-cols-2 gap-3 text-center text-sm'>
            <Link to='/cart' onClick={hideAddedToCart} className='flex items-center justify-center border border-ink px-3 py-3 transition-colors hover:bg-line'>{t('addedToCart.viewCart')}</Link>
            <Link to='/place-order' onClick={hideAddedToCart} className='flex items-center justify-center border border-ink bg-ink px-3 py-3 text-paper transition-colors hover:bg-ink/85'>{t('addedToCart.checkout')}</Link>
          </div>
        </div>
      )}
    </div>
  )
}

export default AddedToCart
