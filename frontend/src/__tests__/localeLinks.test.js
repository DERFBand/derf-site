import { render, screen } from '@testing-library/react'

import LocaleLinks from '../components/LocaleLinks'

const routerState = {
  locale: 'ru',
  isReady: true,
  asPath: '/media',
}

jest.mock('next/router', () => ({
  useRouter: () => routerState,
}))

jest.mock('next-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: 'ru' } }),
}))

jest.mock('next/link', () => ({
  __esModule: true,
  default: ({ href, locale, children, ...props }) => {
    const prefix = locale === 'en-GB' ? '' : `/${locale}`
    const path = href === '/' ? prefix || '/' : `${prefix}${href}`
    return (
      <a href={path} {...props}>
        {children}
      </a>
    )
  },
}))

const jamfestQuery = `album=${encodeURIComponent('album:D.E.R.F. at JamFest 2025-10-26')}`

describe('locale links', () => {
  beforeEach(() => {
    routerState.locale = 'ru'
    routerState.isReady = true
    routerState.asPath = '/media'
    window.history.replaceState({}, '', '/ru/media')
  })

  it('keeps the current album query on every language link', () => {
    routerState.asPath = `/media?${jamfestQuery}`
    window.history.replaceState({}, '', `/ru/media?${jamfestQuery}`)
    render(<LocaleLinks />)
    expect(screen.getByRole('link', { name: 'Deutsch' })).toHaveAttribute('href', `/de/media?${jamfestQuery}`)
    expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute('href', `/media?${jamfestQuery}`)
    expect(screen.getByRole('link', { name: 'Русский' })).toHaveAttribute('href', `/ru/media?${jamfestQuery}`)
    expect(screen.getByRole('link', { name: 'Français' })).toHaveAttribute('href', `/fr/media?${jamfestQuery}`)
  })

  it('drops a previous album query when the current media URL is clean', () => {
    routerState.asPath = `/media?${jamfestQuery}`
    window.history.replaceState({}, '', '/ru/media')
    render(<LocaleLinks />)
    expect(screen.getByRole('link', { name: 'Deutsch' })).toHaveAttribute('href', '/de/media')
    expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute('href', '/media')
    expect(screen.getByRole('link', { name: 'Русский' })).toHaveAttribute('href', '/ru/media')
    expect(screen.getByRole('link', { name: 'Français' })).toHaveAttribute('href', '/fr/media')
  })

  it('keeps the server path on language links until the router is ready', () => {
    routerState.isReady = false
    routerState.asPath = `/media?${jamfestQuery}`
    window.history.replaceState({}, '', '/ru/media')
    render(<LocaleLinks />)
    expect(screen.getByRole('link', { name: 'Deutsch' })).toHaveAttribute('href', `/de/media?${jamfestQuery}`)
    expect(screen.getByRole('link', { name: 'English' })).toHaveAttribute('href', `/media?${jamfestQuery}`)
  })
})
