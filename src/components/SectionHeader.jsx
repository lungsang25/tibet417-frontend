import React from 'react'
import { useTranslation } from 'react-i18next'
import { LocalizedLink as Link } from '../hooks/useLocalizedNavigation'
import Title from './Title'

/**
 * Header shared by the homepage sections: title, description and, when `href`
 * is given, the "View all" link on the right.
 */
const SectionHeader = ({ text1, text2, description, href, linkLabel }) => {
  const { t } = useTranslation()

  return (
    <div className='flex items-end justify-between gap-6 border-b border-line pb-5'>
      <div>
        <div className='text-2xl sm:text-3xl'>
          <Title text1={text1} text2={text2} />
        </div>
        {description && (
          <p className='max-w-xl text-sm text-stone'>{description}</p>
        )}
      </div>
      {href && (
        <Link
          to={href}
          onClick={() => scrollTo(0, 0)}
          className='shrink-0 whitespace-nowrap text-[11px] uppercase tracking-label text-ink border-b border-ink pb-1 hover:text-stone hover:border-stone transition-colors duration-300'
        >
          {linkLabel ?? t('common:actions.viewAll')}
        </Link>
      )}
    </div>
  )
}

export default SectionHeader
