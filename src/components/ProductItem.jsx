import React, { useContext, useRef, useState } from 'react'
import { ShopContext } from '../context/ShopContext'
import { LocalizedLink as Link } from '../hooks/useLocalizedNavigation'
import { getMediumImage, getSrcSet } from '../utils/imageUtils'
import OptimizedImage from './OptimizedImage'
import { useTranslation } from 'react-i18next'
import { toast } from 'react-toastify'
import PriceTag from './PriceTag'

// Matches the 2/3/4-column grids these cards actually render in
// (Collection.jsx, ProductSection.jsx, RelatedProducts.jsx) so the browser
// doesn't fetch a desktop-sized image on a phone.
const CARD_SIZES = '(min-width: 1024px) 23vw, (min-width: 640px) 30vw, 47vw'

const ProductItem = ({id,image,name,price,priority = false,badge,sizes}) => {
    const { t } = useTranslation();
    const {currency, addToCart, showAddedToCart, isInWishlist, addToWishlist, removeFromWishlist, products, getPriceInfo} = useContext(ShopContext);
    // Looked up here, by id, so every grid that renders a card (home rails,
    // Collection, Wishlist, LookModal, RelatedProducts) shows the sale without
    // each having to pass it down.
    const { price: currentPrice, originalPrice, percentOff } = getPriceInfo(id, price);
    const onSale = originalPrice !== null;
    const images = Array.isArray(image) && image.length ? image : [image];
    const sliderRef = useRef(null);
    const [activeIndex, setActiveIndex] = useState(0);

    const handleScroll = (e) => {
        const el = e.currentTarget;
        setActiveIndex(Math.round(el.scrollLeft / el.clientWidth));
    };

    const goTo = (e, i) => {
        e.preventDefault();
        e.stopPropagation();
        const el = sliderRef.current;
        if (el) el.scrollTo({ left: i * el.clientWidth, behavior: 'smooth' });
    };
    const [isAddingToCart, setIsAddingToCart] = useState(false);
    const inWishlist = isInWishlist(id);

    const handleQuickAdd = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        
        if (isAddingToCart) return;
        
        const product = products.find(p => p._id === id);
        if (!product || !product.sizes || product.sizes.length === 0) {
            toast.error('Product sizes not available');
            return;
        }

        setIsAddingToCart(true);
        try {
            await addToCart(id, product.sizes[0]);
            showAddedToCart({ productId: id, size: product.sizes[0], quantity: 1 });
        } catch (error) {
            console.error(error);
        } finally {
            setIsAddingToCart(false);
        }
    };

    const handleWishlistToggle = async (e) => {
        e.preventDefault();
        e.stopPropagation();
        
        if (inWishlist) {
            await removeFromWishlist(id);
        } else {
            await addToWishlist(id);
        }
    };

  return (
    <Link onClick={()=>scrollTo(0,0)} className='group block cursor-pointer' to={`/product/${id}`}>
      <div className='relative aspect-[3/4] w-full overflow-hidden bg-line'>
        {/* Swipeable slides (scroll-snap); dots below mirror the position */}
        <div
          ref={sliderRef}
          onScroll={handleScroll}
          className='absolute inset-0 flex overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
        >
          {images.map((img, i) => (
            <div key={i} className='relative h-full w-full shrink-0 snap-center'>
              <OptimizedImage
                src={getMediumImage(img)}
                srcSet={getSrcSet(img)}
                sizes={CARD_SIZES}
                alt={i === 0 ? name : ''}
                priority={priority && i === 0}
                containerClassName='w-full h-full'
                className='transition-transform duration-700 ease-out group-hover:scale-[1.04]'
              />
            </div>
          ))}
        </div>

        {/* Prev/next arrows, desktop hover only (touch users swipe) */}
        {images.length > 1 && (
          <>
            {activeIndex > 0 && (
              <button type='button' onClick={(e) => goTo(e, activeIndex - 1)} aria-label='Previous image'
                className='hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 items-center justify-center rounded-full bg-white/90 hover:bg-white text-ink opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10'>
                <svg className='w-4 h-4' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'><path d='M15 18l-6-6 6-6' /></svg>
              </button>
            )}
            {activeIndex < images.length - 1 && (
              <button type='button' onClick={(e) => goTo(e, activeIndex + 1)} aria-label='Next image'
                className='hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 items-center justify-center rounded-full bg-white/90 hover:bg-white text-ink opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10'>
                <svg className='w-4 h-4' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2'><path d='M9 18l6-6-6-6' /></svg>
              </button>
            )}
          </>
        )}

        {(onSale || badge) && (
          <span className={`absolute top-3 left-3 px-2.5 py-1 text-[10px] uppercase tracking-label ${onSale ? 'bg-ink text-paper' : 'bg-white/95 text-ink'}`}>
            {onSale ? t('common:sale.badge', { percent: percentOff }) : badge}
          </span>
        )}

        {/* Wishlist Button - Top Right */}
        <button
          type='button'
          onClick={handleWishlistToggle}
          aria-label={inWishlist ? t('common:actions.removeFromWishlist') : t('common:actions.addToWishlist')}
          className='absolute top-3 right-3 w-9 h-9 flex items-center justify-center bg-white/90 hover:bg-white rounded-full transition-all duration-300 opacity-0 group-hover:opacity-100 sm:opacity-100 sm:group-hover:opacity-100 z-10'
        >
          <svg
            className={`w-5 h-5 transition-colors duration-300 ${inWishlist ? 'fill-red-500 stroke-red-500' : 'fill-none stroke-ink'}`}
            viewBox="0 0 24 24"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </button>

        {/* Quick Add Button - Bottom Center on Hover */}
        <button
          type='button'
          onClick={handleQuickAdd}
          disabled={isAddingToCart}
          aria-label={t('common:actions.quickAdd')}
          className='absolute bottom-0 left-0 right-0 bg-ink text-paper py-3 text-sm uppercase tracking-label transition-all duration-300 translate-y-full group-hover:translate-y-0 disabled:opacity-50 z-10'
        >
          {isAddingToCart ? t('common:actions.adding') : t('common:actions.quickAdd')}
        </button>
      </div>

      {images.length > 1 && (
        <div className='flex justify-center gap-1.5 pt-3' aria-hidden='true'>
          {images.map((_, i) => (
            <span key={i} className={`h-1.5 w-1.5 rounded-full transition-colors ${i === activeIndex ? 'bg-ink' : 'bg-line'}`} />
          ))}
        </div>
      )}

      <p className='pt-3 text-sm text-ink line-clamp-1'>{name}</p>
      <p className='pt-1 text-sm text-stone'>
        <PriceTag currency={currency} price={currentPrice} originalPrice={originalPrice} />
      </p>
    </Link>
  )
}

export default ProductItem
