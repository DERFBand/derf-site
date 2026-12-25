jest.mock('next/head', () => ({
  __esModule: true,
  default: ({ children }) => children,
}))

jest.mock('next/router', () => ({
  useRouter: () => ({ locale: 'en-GB', isReady: true, query: {} }),
}))

jest.mock('next-i18next', () => {
  const dictionary = require('../../public/locales/en-GB/common.json')
  const t = (key) => {
    if (key === 'meta.homeTitle') return 'translated-home-title'
    return key.split('.').reduce((node, part) => node?.[part], dictionary) || key
  }
  return {
    useTranslation: () => ({ t, i18n: { language: 'en-GB' } }),
  }
})

jest.mock('../lib/contentApi', () => ({
  fetchHomeContent: jest.fn(),
  fetchMediaList: jest.fn(),
  fetchSongs: jest.fn(),
  fetchSiteLinks: jest.fn(),
}))

import fs from 'fs'
import path from 'path'
import { render, screen, waitFor } from '@testing-library/react'

import Home from '../pages/index'
import { SITE_LOCALES } from '../lib/locale'
import { fetchHomeContent, fetchMediaList, fetchSiteLinks, fetchSongs } from '../lib/contentApi'

const HOME_TITLES = {
  de: 'D.E.R.F. — Offizielle Website der Metal-Band aus Sankt Petersburg (DERF)',
  'en-GB': 'D.E.R.F. — Official site of the Saint Petersburg metal band (DERF)',
  ru: 'D.E.R.F. — Официальный сайт метал-группы из Санкт-Петербурга (DERF)',
  fr: 'D.E.R.F. — Site officiel du groupe de metal de Saint-Pétersbourg (DERF)',
}

function readDictionary(locale) {
  return JSON.parse(
    fs.readFileSync(path.join(__dirname, '../../public/locales', locale, 'common.json'), 'utf8'),
  )
}

function bandNameCount(title) {
  return title.split('D.E.R.F.').length - 1
}

describe('homepage title', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    document.querySelectorAll('title').forEach((node) => node.remove())
    fetchHomeContent.mockResolvedValue({
      latest_release: null,
      next_event: null,
      press_items: [],
      featured_media: [],
    })
    fetchMediaList.mockResolvedValue([])
    fetchSongs.mockResolvedValue([])
    fetchSiteLinks.mockResolvedValue([])
  })

  it.each(SITE_LOCALES)('gives the %s homepage its own official title', (locale) => {
    const dictionary = readDictionary(locale)
    const title = dictionary.meta.homeTitle

    expect(title).toBe(HOME_TITLES[locale])
    expect(bandNameCount(title)).toBe(1)
    expect(title).toContain('DERF')
    expect(dictionary.brand).toBe('D.E.R.F.')
  })

  it('uses the translated homepage title and keeps the visible heading D.E.R.F.', async () => {
    render(<Home />)

    await waitFor(() => expect(fetchHomeContent).toHaveBeenCalled())
    expect(document.querySelector('title')?.textContent).toBe('translated-home-title')
    expect(screen.getByRole('heading', { level: 1, name: 'D.E.R.F.' })).toBeInTheDocument()
  })
})
