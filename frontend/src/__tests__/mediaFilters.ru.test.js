import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import Media from '../pages/media'
import { fetchMediaList } from '../lib/contentApi'

jest.mock('next/router', () => ({
  useRouter: () => ({ locale: 'ru', isReady: true, query: {} }),
}))

jest.mock('next-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: { language: 'ru' } }),
}))

jest.mock('../context/SiteSettingsContext', () => ({
  useSiteSettings: () => ({ siteName: 'D.E.R.F.' }),
}))

jest.mock('../components/MediaGrid', () => ({ items }) => (
  <div>{items.map((item) => item.title || `media:${item.id}`).join(',')}</div>
))

jest.mock('../lib/contentApi', () => ({
  fetchMediaList: jest.fn(),
}))

describe('media filters on /ru', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('shows Russian album chips that match the section headings', async () => {
    fetchMediaList.mockResolvedValueOnce([
      {
        id: 1,
        media_type: 'photo',
        album_title: 'Community wall photos',
        title: 'Фотографии стены сообщества',
        source_id: '457239019',
      },
      {
        id: 2,
        media_type: 'photo',
        album_title: 'Posters',
        title: 'Афиши',
        source_id: '457239546',
      },
    ])
    render(<Media />)
    await waitFor(() => expect(screen.queryByText('status.loading')).not.toBeInTheDocument())
    expect(screen.getByRole('heading', { name: 'Афиши' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Афиши' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Фотографии стены сообщества' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Posters' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Community wall photos' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Афиши' }))
    expect(screen.getByRole('heading', { name: 'Афиши' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Фотографии стены сообщества' })).not.toBeInTheDocument()
  })

  it('shows a Russian premiere concert chip beside the other concert chips', async () => {
    fetchMediaList.mockResolvedValueOnce([
      {
        id: 3,
        media_type: 'video',
        title: 'D.E.R.F. - Save your life - Premiere Concert, St. Petersburg, 2024-02-01',
        source_id: '456239031',
      },
      {
        id: 4,
        media_type: 'video',
        title: 'D.E.R.F. - Das Licht (СПб, ГаражСарай, 13.07.2025)',
        source_id: '456239115',
      },
    ])
    render(<Media />)
    await waitFor(() => expect(screen.queryByText('status.loading')).not.toBeInTheDocument())
    expect(fetchMediaList).toHaveBeenCalledWith({ lang: 'ru' })
    fireEvent.click(screen.getByText('filters.videos'))
    expect(screen.getByRole('button', { name: '2024-02-01 · Премьерный концерт' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '2024-02-01 · Премьерный концерт' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2025-07-13 · ГаражСарай' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '2024-02-01 · Premiere Concert' })).not.toBeInTheDocument()
  })

  it('keeps Russian album chips on the all filter', async () => {
    fetchMediaList.mockResolvedValueOnce([
      {
        id: 1,
        media_type: 'photo',
        album_title: 'Community wall photos',
        title: 'Фотографии стены сообщества',
        source_id: '457239019',
      },
      {
        id: 5,
        media_type: 'video',
        title: 'D.E.R.F. - Das Licht (СПб, ГаражСарай, 13.07.2025)',
        source_id: '456239115',
      },
    ])
    render(<Media />)
    await waitFor(() => expect(screen.queryByText('status.loading')).not.toBeInTheDocument())
    fireEvent.click(screen.getByText('filters.all'))
    expect(screen.getByRole('button', { name: 'Фотографии стены сообщества' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Community wall photos' })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Фотографии стены сообщества' }))
    expect(screen.getByRole('heading', { name: 'Фотографии стены сообщества' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: '2025-07-13 · ГаражСарай' })).not.toBeInTheDocument()
  })
})
