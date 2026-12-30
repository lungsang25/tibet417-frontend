import React from 'react'
import { useTranslation } from 'react-i18next'
import SectionHeader from './SectionHeader'
import LookGrid from './LookGrid'
import useLooks from '../hooks/useLooks'

const MAX_LOOKS = 8

/**
 * "Dive into Style" — the newest model photos wearing store clothes. The rest
 * are on /style.
 */
const StyleSection = () => {
  const { t } = useTranslation('home')
  const looks = useLooks()

  if (looks?.length === 0) return null

  return (
    <section className='py-12 sm:py-16'>
      <SectionHeader
        text1={t('sections.style.text1')}
        text2={t('sections.style.text2')}
        description={t('sections.style.description')}
        href='/style'
      />
      <LookGrid looks={looks?.slice(0, MAX_LOOKS) ?? null} />
    </section>
  )
}

export default StyleSection
