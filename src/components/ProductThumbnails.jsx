import React, { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getMediumImage } from '../utils/imageUtils'

const VISIBLE = 4

const Arrow = ({ direction, disabled, onClick, label }) => (
  <button
    type='button'
    onClick={onClick}
    disabled={disabled}
    aria-label={label}
    className='shrink-0 w-8 h-11 flex items-center justify-center text-ink disabled:opacity-25'
  >
    <svg className='w-5 h-5' viewBox='0 0 24 24' fill='none' stroke='currentColor' strokeWidth='2' aria-hidden='true'>
      <path d={direction === 'left' ? 'M15 18l-6-6 6-6' : 'M9 18l6-6-6-6'} />
    </svg>
  </button>
)

// Row of small photos under the main one: four at a time, the rest reached by
// swiping or with the arrows.
const ProductThumbnails = ({ images, activeImage, onSelect, name }) => {
  const { t } = useTranslation('product')
  const rowRef = useRef(null)
  const [edges, setEdges] = useState({ start: true, end: false })
  const activeIndex = images.indexOf(activeImage)
  const canSlide = images.length > VISIBLE

  const updateEdges = useCallback(() => {
    const row = rowRef.current
    if (!row) return
    const start = row.scrollLeft <= 2
    const end = row.scrollLeft + row.clientWidth >= row.scrollWidth - 2
    setEdges((prev) => (prev.start === start && prev.end === end ? prev : { start, end }))
  }, [])

  useEffect(() => {
    updateEdges()
    window.addEventListener('resize', updateEdges)
    return () => window.removeEventListener('resize', updateEdges)
  }, [images, updateEdges])

  // Keep the selected photo in view, also when it was changed in the lightbox.
  // Scrolls only the row; scrollIntoView could move the whole page.
  useEffect(() => {
    const row = rowRef.current
    const thumb = row?.children[activeIndex]
    if (!thumb) return
    const left = thumb.offsetLeft
    const right = left + thumb.offsetWidth
    if (left < row.scrollLeft) {
      row.scrollTo({ left, behavior: 'smooth' })
    } else if (right > row.scrollLeft + row.clientWidth) {
      row.scrollTo({ left: right - row.clientWidth, behavior: 'smooth' })
    }
  }, [activeIndex, images])

  const slide = (direction) => {
    const row = rowRef.current
    row.scrollBy({ left: direction * row.clientWidth, behavior: 'smooth' })
  }

  return (
    <div className='flex items-center gap-1'>
      {canSlide && <Arrow direction='left' disabled={edges.start} onClick={() => slide(-1)} label={t('lightbox.previous')} />}
      <div
        ref={rowRef}
        onScroll={updateEdges}
        className='relative flex-1 min-w-0 flex gap-2 overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'
      >
        {images.map((item, index) => (
          <button
            type='button'
            key={index}
            onClick={() => onSelect(item)}
            aria-pressed={index === activeIndex}
            aria-label={t('imgAltView', { name, index: index + 1 })}
            className='relative shrink-0 snap-start w-[calc((100%-1.5rem)/4)] aspect-[3/4] bg-line border-0 p-0'
          >
            <img src={getMediumImage(item)} className='w-full h-full object-cover' alt='' loading='lazy' />
            {index === activeIndex && <span className='absolute inset-0 ring-2 ring-inset ring-ink' />}
          </button>
        ))}
      </div>
      {canSlide && <Arrow direction='right' disabled={edges.end} onClick={() => slide(1)} label={t('lightbox.next')} />}
    </div>
  )
}

export default ProductThumbnails
