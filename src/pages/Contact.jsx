import React from 'react'
import { useTranslation } from 'react-i18next'
import Title from '../components/Title'
import SEO from '../components/SEO'
import SocialLinks from '../components/SocialLinks'
import { business, contactAddress } from '../config/site'
// Displayed at max-w-[480px]; 480/960 covers 1x/2x at that display size
// without shipping the full-resolution source (was a 1.1MB PNG).
import contact_img from '../assets/contact_img.png?w=480;960&format=avif;webp;png&quality=75&as=picture'

const Contact = () => {
  const { t } = useTranslation('contact')
  const { telephone, email } = business
  const { streetAddress, postalCode, addressLocality } = contactAddress
  const hasAddress = streetAddress && postalCode && addressLocality

  return (
    <div>
      <SEO
        title={t('seo.title')}
        description={t('seo.description')}
        path='/contact'
        breadcrumb={[{ name: 'Home', path: '/' }, { name: 'Contact' }]}
      />

      <div className='text-center text-2xl pt-10 border-t'>
          <Title text1={t('heading.text1')} text2={t('heading.text2')} as='h1' />
      </div>

      <div className='my-10 flex flex-col justify-center md:flex-row gap-10 mb-28'>
        <picture>
          {contact_img.sources.avif && <source type='image/avif' srcSet={contact_img.sources.avif} sizes='(min-width: 768px) 480px, 100vw' />}
          {contact_img.sources.webp && <source type='image/webp' srcSet={contact_img.sources.webp} sizes='(min-width: 768px) 480px, 100vw' />}
          <img className='w-full md:max-w-[480px]' src={contact_img.img.src} alt={t('imgAlt')} loading='lazy' />
        </picture>
        <div className='flex flex-col justify-center items-start gap-6'>
          <h2 className='font-semibold text-xl text-gray-600'>{t('ourStore')}</h2>

          {/*
            This block previously printed Faker.js template data — "54709 Willms
            Station, Suite 350, Washington, USA" and "Tel: (415) 555-0132".
            Google indexed those as facts and still repeats them in its AI
            Overview for tibet417.com, which is why the site reads as a US
            storefront despite selling exclusively into Switzerland.

            The address now comes from contactAddress in src/config/site.js
            (not the registered seat in `business`) and is omitted entirely
            until it is filled in. Showing nothing is correct; showing something
            invented is what created the problem.
          */}
          {hasAddress ? (
            <address className='text-gray-500 not-italic'>
              {streetAddress}<br />
              {postalCode} {addressLocality}<br />
              {t('switzerland')}
            </address>
          ) : (
            /* Points at email, which works, rather than at the Impressum
               for an address that is not published yet — that pairing was a
               dead end in both directions. Both pages fill themselves in from
               src/config/site.js the moment the address is set. */
            <p className='text-gray-500'>
              {t('noAddressText')}
            </p>
          )}

          <p className='text-gray-500'>
            {telephone && <>{t('telLabel')} {telephone}<br /></>}
            {t('emailLabel')} <a href={`mailto:${email}`} className='underline'>{email}</a>
          </p>

          <div className='flex flex-col gap-3'>
            <p className='text-gray-500'>{t('followUs')}</p>
            <SocialLinks />
          </div>
        </div>
      </div>
    </div>
  )
}

export default Contact
