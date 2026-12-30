import React from 'react'
import { useTranslation } from 'react-i18next'
import Title from '../components/Title'
import LookGrid from '../components/LookGrid'
import SEO from '../components/SEO'
import { LocalizedLink as Link } from '../hooks/useLocalizedNavigation'
import useLooks from '../hooks/useLooks'

/** Every look — the "View all" page behind the homepage's "Dive into Style". */
const Style = () => {
  const { t } = useTranslation('home')
  const looks = useLooks()
  const isEmpty = looks !== null && looks.length === 0

  return (
    <div className='pt-10 border-t'>
      <SEO
        title={t('stylePage.title')}
        description={t('stylePage.description')}
        path='/style'
        noindex={isEmpty}
        breadcrumb={[{ name: 'Home', path: '/' }, { name: 'Style' }]}
      />
      <div className='text-2xl sm:text-3xl'>
        <Title text1={t('sections.style.text1')} text2={t('sections.style.text2')} as='h1' />
      </div>
      <p className='max-w-xl text-sm text-stone'>{t('sections.style.description')}</p>

      {isEmpty ? (
        <p className='text-stone py-10'>
          {t('collection:empty.text')} <Link to='/collection' className='underline'>{t('collection:empty.linkText')}</Link>.
        </p>
      ) : (
        <LookGrid looks={looks} skeletonCount={8} />
      )}
    </div>
  )
}

export default Style
