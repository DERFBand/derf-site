import { HERO_PHOTO_URL, heroPhotoUrl } from '../lib/heroPhoto'

describe('heroPhotoUrl', () => {
  it('falls back to the concert photo when the gallery is empty', () => {
    expect(heroPhotoUrl([])).toBe(HERO_PHOTO_URL)
  })

  it('ignores the logo placeholder and keeps a real photo', () => {
    expect(
      heroPhotoUrl([
        { media_type: 'photo', url: '/assets/logo-placeholder.svg', thumbnail_url: '/assets/logo-placeholder.svg' },
        { media_type: 'photo', url: '/assets/bg-hero.jpg', thumbnail_url: '/assets/bg-hero.jpg' },
      ]),
    ).toBe('/assets/bg-hero.jpg')
  })
})
