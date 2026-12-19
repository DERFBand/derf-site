jest.mock('next-i18next', () => ({
  useTranslation: () => ({ t: (key) => key }),
}))

jest.mock('../context/SiteSettingsContext', () => ({
  useSiteSettings: () => ({ siteName: 'D.E.R.F.' }),
}))

import { render, screen } from '@testing-library/react'

import NotFound from '../pages/404'

describe('not found page', () => {
  it('uses the translated missing-page sentence', () => {
    render(<NotFound />)
    expect(screen.getByRole('heading', { name: 'pages.notFound' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'actions.home' })).toHaveAttribute('href', '/')
  })
})
