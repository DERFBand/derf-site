import { fireEvent, render, screen, waitFor } from '@testing-library/react'

import Media from '../pages/media'
import { fetchMediaList } from '../lib/contentApi'

const mockCatalog = { language: 'ru' }

jest.mock('next/router', () => ({
  useRouter: () => ({ locale: mockCatalog.language, isReady: true, query: {} }),
}))

jest.mock('next-i18next', () => ({
  useTranslation: () => ({ t: (key) => key, i18n: mockCatalog }),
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

const ALBUMS = {
  ru: [
    ['Community wall photos', 'Фотографии стены сообщества', '457239019'],
    ['D.E.R.F. at JamFest 2025-10-26', 'D.E.R.F. на JamFest 2025-10-26', '457239447'],
    ['Musicians of D.E.R.F.', 'Музыканты группы D.E.R.F.', '457239078'],
    ['Posters', 'Афиши', '457239546'],
    ['Logo pictures', 'Изображения логотипа', '457239001'],
  ],
  de: [
    ['Community wall photos', 'Fotos der Community-Pinnwand', '457239019'],
    ['D.E.R.F. at JamFest 2025-10-26', 'D.E.R.F. beim JamFest 2025-10-26', '457239447'],
    ['Musicians of D.E.R.F.', 'Musiker der Band D.E.R.F.', '457239078'],
    ['Posters', 'Plakate', '457239546'],
    ['Logo pictures', 'Logo-Bilder', '457239001'],
  ],
  fr: [
    ['Community wall photos', 'Photos du mur de la communauté', '457239019'],
    ['D.E.R.F. at JamFest 2025-10-26', 'D.E.R.F. au JamFest 2025-10-26', '457239447'],
    ['Musicians of D.E.R.F.', 'Musiciens du groupe D.E.R.F.', '457239078'],
    ['Posters', 'Affiches', '457239546'],
    ['Logo pictures', 'Images du logo', '457239001'],
  ],
}

const PREMIERE = {
  ru: 'Премьерный концерт',
  de: 'Premierenkonzert',
  fr: 'Concert inaugural',
}

function albumByEnglishTitle(lang, englishTitle) {
  return ALBUMS[lang].find(([albumTitle]) => albumTitle === englishTitle)
}

function buildAlbumItems(lang) {
  return ALBUMS[lang].map(([albumTitle, title, sourceId], index) => ({
    id: index + 1,
    media_type: 'photo',
    album_title: albumTitle,
    title,
    source_id: sourceId,
  }))
}

describe.each(['ru', 'de', 'fr'])('media filters on /%s', (lang) => {
  beforeEach(() => {
    mockCatalog.language = lang
    jest.clearAllMocks()
  })

  it('shows album chips that match the section headings', async () => {
    fetchMediaList.mockResolvedValueOnce(buildAlbumItems(lang))
    render(<Media />)
    await waitFor(() => expect(screen.queryByText('status.loading')).not.toBeInTheDocument())
    expect(fetchMediaList).toHaveBeenCalledWith({ lang })
    for (const [albumTitle, title] of ALBUMS[lang]) {
      expect(screen.getByRole('heading', { name: title })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: title })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: albumTitle })).not.toBeInTheDocument()
    }
    const [, postersTitle] = albumByEnglishTitle(lang, 'Posters')
    const [, wallTitle] = albumByEnglishTitle(lang, 'Community wall photos')
    fireEvent.click(screen.getByRole('button', { name: postersTitle }))
    expect(screen.getByRole('heading', { name: postersTitle })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: wallTitle })).not.toBeInTheDocument()
  })

  it('shows a premiere concert chip beside the other concert chips', async () => {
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
    fireEvent.click(screen.getByText('filters.videos'))
    const premiereChip = `2024-02-01 · ${PREMIERE[lang]}`
    expect(screen.getByRole('button', { name: premiereChip })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: premiereChip })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: '2025-07-13 · ГаражСарай' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '2024-02-01 · Premiere Concert' })).not.toBeInTheDocument()
  })

  it('keeps album chips on the all filter', async () => {
    const [wallAlbumTitle, wallTitle, wallSourceId] = albumByEnglishTitle(lang, 'Community wall photos')
    fetchMediaList.mockResolvedValueOnce([
      {
        id: 1,
        media_type: 'photo',
        album_title: wallAlbumTitle,
        title: wallTitle,
        source_id: wallSourceId,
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
    expect(screen.getByRole('button', { name: wallTitle })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: wallAlbumTitle })).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: wallTitle }))
    expect(screen.getByRole('heading', { name: wallTitle })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: '2025-07-13 · ГаражСарай' })).not.toBeInTheDocument()
  })
})
