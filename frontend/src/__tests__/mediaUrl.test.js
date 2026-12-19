import { galleryHref, galleryImageSrc, galleryPageHref, mediaSrc } from '../lib/mediaUrl'

describe('mediaUrl', () => {
  it('leaves local gallery assets on the site origin', () => {
    expect(mediaSrc('/assets/gallery/photos/457239017.jpg')).toBe('/assets/gallery/photos/457239017.jpg')
  })

  it('sends uploaded /media files to the API host', () => {
    expect(mediaSrc('/media/uploaded.jpg')).toBe('http://localhost:8000/media/uploaded.jpg')
  })

  it('does not use a video watch URL as the gallery image', () => {
    const item = {
      media_type: 'video',
      url: 'https://www.youtube.com/watch?v=ct5OkX1hUqU',
      thumbnail_url: '/assets/gallery/videos/yt-ct5OkX1hUqU.jpg',
    }
    expect(galleryImageSrc(item)).toBe('/assets/gallery/videos/yt-ct5OkX1hUqU.jpg')
    expect(galleryHref(item)).toBe('https://www.youtube.com/watch?v=ct5OkX1hUqU')
  })

  it('opens photos on the gallery page instead of a bare image URL', () => {
    const item = {
      media_type: 'photo',
      url: '/assets/gallery/photos/457239447.jpg',
      album_title: 'D.E.R.F. на JamFest 2025-10-26',
      title: 'D.E.R.F. at JamFest, 26 October 2025',
    }
    expect(galleryPageHref(item)).toBe(
      `/media?album=${encodeURIComponent('album:D.E.R.F. на JamFest 2025-10-26')}`,
    )
    expect(galleryHref(item)).toBe('/assets/gallery/photos/457239447.jpg')
  })
})
