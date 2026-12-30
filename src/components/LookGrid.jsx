import React, { useState } from 'react'
import { useTranslation } from 'react-i18next'
import OptimizedImage from './OptimizedImage'
import LookModal from './LookModal'
import { getOptimizedImage, getSrcSet } from '../utils/imageUtils'

const TILE_SIZES = '(min-width: 1024px) 23vw, (min-width: 640px) 30vw, 47vw'

const LookTileSkeleton = () => <div className='aspect-[3/4] w-full bg-line animate-pulse' />

/**
 * Grid of look photos (see useLooks); skeletons while `looks` is null. Each
 * photo opens a popup listing the tagged products as ordinary product cards.
 */
const LookGrid = ({ looks, skeletonCount = 4 }) => {
  const { t } = useTranslation('home')
  const [activeId, setActiveId] = useState(null)
  const activeLook = looks?.find((look) => look._id === activeId) ?? null

  return (
    <>
      <div className='mt-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-x-4 sm:gap-x-6 gap-y-10'>
        {looks === null
          ? Array.from({ length: skeletonCount }).map((_, index) => <LookTileSkeleton key={index} />)
          : looks.map((look, index) => (
              <button
                key={look._id}
                type='button'
                onClick={() => setActiveId(look._id)}
                aria-haspopup='dialog'
                className='group block text-left'
              >
                <div className='relative aspect-[3/4] w-full overflow-hidden bg-line'>
                  <OptimizedImage
                    src={getOptimizedImage(look.image, { width: 800, height: 1200 })}
                    srcSet={getSrcSet(look.image, [240, 400, 600, 800], 1.5)}
                    sizes={TILE_SIZES}
                    alt={look.title || t('sections.style.alt')}
                    priority={index < 4}
                    containerClassName='w-full h-full'
                    className='transition-transform duration-700 ease-out group-hover:scale-[1.04]'
                  />
                </div>
                <p className='pt-3 text-[11px] uppercase tracking-label text-ink border-b border-transparent group-hover:text-stone transition-colors duration-300'>
                  {look.title || t('sections.style.cta')}
                </p>
              </button>
            ))}
      </div>

      <LookModal look={activeLook} onClose={() => setActiveId(null)} />
    </>
  )
}

export default LookGrid
