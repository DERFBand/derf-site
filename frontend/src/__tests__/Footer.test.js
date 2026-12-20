jest.mock('next/router', () => ({
  useRouter: () => ({ locale: 'ru', isReady: true }),
}))

jest.mock('next-i18next', () => {
  const dictionary = require('../../public/locales/en-GB/common.json')

  function translate(key, values) {
    const template = key.split('.').reduce((node, part) => (node == null ? node : node[part]), dictionary)
    if (typeof template !== 'string') {
      return key
    }
    if (!values) {
      return template
    }
    return Object.keys(values).reduce(
      (text, name) => text.replaceAll(`{{${name}}}`, String(values[name])),
      template,
    )
  }

  return {
    useTranslation: () => ({ t: translate }),
  }
})

jest.mock('../lib/contentApi', () => ({
  fetchSiteLinks: jest.fn(),
}))

jest.mock('../context/AuthContext', () => ({
  useAuth: () => ({ user: null }),
}))

import { render, screen, waitFor } from '@testing-library/react'

import Footer from '../components/Footer'
import { fetchSiteLinks } from '../lib/contentApi'

describe('Footer', () => {
  it('renders links from API', async () => {
    fetchSiteLinks.mockResolvedValueOnce([
      { id: 1, label: 'VK', url: 'https://vk.com' },
      { id: 2, label: 'YouTube', url: 'https://youtube.com' },
    ])

    render(<Footer />)

    await waitFor(() => {
      expect(screen.getByText('VK')).toBeInTheDocument()
      expect(screen.getByText('YouTube')).toBeInTheDocument()
    })
    expect(fetchSiteLinks).toHaveBeenCalledWith('ru')
  })

  it('prints one period after D.E.R.F. in the copyright line', async () => {
    fetchSiteLinks.mockResolvedValueOnce([])

    render(<Footer />)

    const year = new Date().getFullYear()
    expect(screen.getByText(`© ${year} D.E.R.F. All rights reserved.`)).toBeInTheDocument()
  })

  it('keeps the published wordmark tracking', async () => {
    fetchSiteLinks.mockResolvedValueOnce([])

    render(<Footer />)

    expect(screen.getByText('D.E.R.F.')).toHaveClass('tracking-[0.22em]')
  })
})
