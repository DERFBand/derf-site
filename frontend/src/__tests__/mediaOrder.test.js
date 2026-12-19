import { albumTitles, groupMediaByAlbum, mediaDate, sortMedia } from '../lib/mediaOrder'

describe('sortMedia', () => {
  it('puts the newest dated item first, including day-month-year titles', () => {
    const sorted = sortMedia([
      { id: 1, media_type: 'video', title: 'Live 2024-02-01', source_id: '1' },
      { id: 2, media_type: 'photo', title: 'Концерт ГаражСарай 01.02.2024', source_id: '10' },
      { id: 3, media_type: 'video', title: 'Страсть Фест 21.08.2026', source_id: '30' },
      { id: 4, media_type: 'photo', title: 'D.E.R.F. at Jamfest', source_id: 'bg', is_featured: true },
      { id: 5, media_type: 'photo', title: 'Community wall photos', source_id: '457239546' },
    ])
    expect(sorted.map((item) => item.id)).toEqual([5, 3, 4, 2, 1])
  })

  it('reads a spaced year-month-day title', () => {
    expect(mediaDate({ title: 'Fish Fabrique, 2024 11 17' })).toBe('2024-11-17')
  })

  it('lists each album once, newest album first', () => {
    expect(albumTitles([
      { title: 'Концерт ГаражСарай 01.02.2024', source_id: '10' },
      { title: 'Community wall photos', source_id: '457239019' },
      { title: 'Community wall photos', source_id: '457239546' },
    ])).toEqual(['Community wall photos', 'Концерт ГаражСарай 01.02.2024'])
  })

  it('groups only neighbouring items that share an album title', () => {
    const groups = groupMediaByAlbum([
      { id: 1, title: 'Фотосессия в Вещёво' },
      { id: 2, title: 'Фотосессия в Вещёво' },
      { id: 3, title: 'Афиши' },
      { id: 4, title: 'Фотосессия в Вещёво' },
    ])
    expect(groups.map((group) => [group.title, group.items.length])).toEqual([
      ['Фотосессия в Вещёво', 2],
      ['Афиши', 1],
      ['Фотосессия в Вещёво', 1],
    ])
  })
})
