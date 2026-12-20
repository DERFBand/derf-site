jest.mock('next/head', () => ({
  __esModule: true,
  default: ({ children }) => children,
}))

jest.mock('../context/SiteSettingsContext', () => ({
  useSiteSettings: () => ({
    siteName: 'D.E.R.F.',
    siteDescription: 'Official band site',
  }),
}))

import { render } from '@testing-library/react'

import SocialMeta from '../components/SocialMeta'
import { SITE_ORIGIN } from '../lib/siteOrigin'

function metaContent(selector) {
  return document.querySelector(selector)?.getAttribute('content')
    ?? document.querySelector(selector)?.getAttribute('href')
}

describe('SocialMeta component', () => {
  beforeEach(() => {
    document.head.innerHTML = ''
  })

  it('renders Open Graph and Twitter tags for the page', () => {
    render(
      <SocialMeta
        title="Thread — D.E.R.F."
        description="Excerpt text"
        image="/assets/bg-hero.jpg"
        path="/forum/5"
        locale="ru"
        defaultLocale="en-GB"
      />,
    )

    expect(metaContent('link[rel="canonical"]')).toBe(`${SITE_ORIGIN}/ru/forum/5`)
    expect(metaContent('meta[property="og:title"]')).toBe('Thread — D.E.R.F.')
    expect(metaContent('meta[property="og:description"]')).toBe('Excerpt text')
    expect(metaContent('meta[property="og:url"]')).toBe(`${SITE_ORIGIN}/ru/forum/5`)
    expect(metaContent('meta[property="og:locale"]')).toBe('ru_RU')
    expect(metaContent('meta[property="og:image"]')).toBe(`${SITE_ORIGIN}/assets/bg-hero.jpg`)
    expect(metaContent('meta[name="twitter:card"]')).toBe('summary_large_image')
    expect(metaContent('meta[name="twitter:title"]')).toBe('Thread — D.E.R.F.')
    expect(metaContent('meta[name="twitter:image"]')).toBe(`${SITE_ORIGIN}/assets/bg-hero.jpg`)
  })
})