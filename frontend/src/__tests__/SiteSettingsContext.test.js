jest.mock('next/router', () => ({
  useRouter: () => ({ locale: 'ru', isReady: true }),
}))

jest.mock('next-i18next', () => ({
  useTranslation: () => ({ t: (key) => key }),
}))

jest.mock('../lib/contentApi', () => ({
  fetchSiteSettings: jest.fn(),
}))

import { render, screen, waitFor } from '@testing-library/react'

import { SiteSettingsProvider, useSiteSettings } from '../context/SiteSettingsContext'
import { fetchSiteSettings } from '../lib/contentApi'

function Probe() {
  const { siteName, siteDescription, siteTitleSuffix } = useSiteSettings()
  return (
    <div>
      <span>{siteName}</span>
      <span>{siteDescription}</span>
      <span>{siteTitleSuffix}</span>
    </div>
  )
}

describe('SiteSettingsContext', () => {
  it('loads settings and exposes computed values', async () => {
    fetchSiteSettings.mockResolvedValueOnce({
      site_name: 'DERF',
      site_description: 'Band website',
    })

    render(
      <SiteSettingsProvider>
        <Probe />
      </SiteSettingsProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('DERF')).toBeInTheDocument()
      expect(screen.getByText('Band website')).toBeInTheDocument()
    })
    expect(fetchSiteSettings).toHaveBeenCalledWith('ru')
  })

  it('falls back to the translated suffix and description', async () => {
    fetchSiteSettings.mockResolvedValueOnce({})

    render(
      <SiteSettingsProvider>
        <Probe />
      </SiteSettingsProvider>
    )

    await waitFor(() => {
      expect(screen.getByText('meta.suffix')).toBeInTheDocument()
      expect(screen.getByText('meta.description')).toBeInTheDocument()
    })
    expect(screen.queryByText('Official')).not.toBeInTheDocument()
    expect(screen.queryByText('D.E.R.F. official band website')).not.toBeInTheDocument()
  })
})
