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
      { id: 1, key: 'vk', label: 'VK', url: 'https://vk.com' },
      { id: 2, key: 'youtube', label: 'YouTube', url: 'https://youtube.com' },
    ])

    render(<Footer />)

    await waitFor(() => {
      expect(screen.getByText('VK')).toBeInTheDocument()
      expect(screen.getByText('YouTube')).toBeInTheDocument()
    })
    expect(screen.getByRole('link', { name: 'VK' }).querySelector('svg')).not.toBeNull()
    expect(screen.getByRole('link', { name: 'YouTube' }).querySelector('svg')).not.toBeNull()
    expect(fetchSiteLinks).toHaveBeenCalledWith('ru')
  })

  it('links the official YouTube artist channel and keeps YouTube Music on Topic', async () => {
    fetchSiteLinks.mockResolvedValueOnce([
      { id: 2, key: 'youtube', label: 'YouTube', url: 'https://www.youtube.com/@D_E_R_F' },
      {
        id: 13,
        key: 'youtube-music',
        label: 'YouTube Music',
        url: 'https://music.youtube.com/channel/UCaOCRCAA9UuWJBdMyh_Dhjw',
      },
    ])

    render(<Footer />)

    const youtube = await screen.findByRole('link', { name: 'YouTube' })
    expect(youtube).toHaveAttribute('href', 'https://www.youtube.com/@D_E_R_F')
    const youtubeMusic = screen.getByRole('link', { name: 'YouTube Music' })
    expect(youtubeMusic).toHaveAttribute(
      'href',
      'https://music.youtube.com/channel/UCaOCRCAA9UuWJBdMyh_Dhjw',
    )
  })

  it('links the official Instagram profile with its platform mark', async () => {
    fetchSiteLinks.mockResolvedValueOnce([
      {
        id: 19,
        key: 'instagram',
        label: 'Instagram',
        url: 'https://www.instagram.com/derf.band/',
      },
    ])

    render(<Footer />)

    const instagram = await screen.findByRole('link', { name: 'Instagram' })
    expect(instagram).toHaveAttribute('href', 'https://www.instagram.com/derf.band/')
    expect(instagram.querySelector('svg')).not.toBeNull()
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
