import { albumTitles, groupMediaByAlbum, mediaDate, sortMedia } from '../lib/mediaOrder'

describe('sortMedia', () => {
  it('puts the newest dated item first, including day-month-year titles', () => {
    const sorted = sortMedia([
      { id: 1, media_type: 'video', title: 'Live 2024-02-01', source_id: '1' },
      { id: 2, media_type: 'photo', title: 'Концерт ГаражСарай 01.02.2024', source_id: '10' },
      { id: 3, media_type: 'video', title: 'Страсть Фест 21.08.2026', source_id: '30' },
      { id: 4, media_type: 'photo', title: 'D.E.R.F. at Jamfest', source_id: 'bg', is_featured: true },
      { id: 5, media_type: 'photo', title: 'Афиши', source_id: '457239546' },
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
      { id: 1, title: 'D.E.R.F.' },
      { id: 2, title: 'D.E.R.F.' },
      { id: 3, title: 'Афиши' },
      { id: 4, title: 'D.E.R.F.' },
    ])
    expect(groups.map((group) => [group.title, group.items.length])).toEqual([
      ['D.E.R.F.', 2],
      ['Афиши', 1],
      ['D.E.R.F.', 1],
    ])
  })

  it('keeps community wall photos in one section after posters leave that album', () => {
    const groups = groupMediaByAlbum(sortMedia([
      { media_type: 'photo', title: 'Афиши', source_id: '457239546' },
      { media_type: 'photo', title: 'D.E.R.F.', source_id: '457239542' },
      { media_type: 'photo', title: 'Community wall photos', source_id: '457239534' },
      { media_type: 'photo', title: 'Community wall photos', source_id: '457239019' },
    ]))
    const wallGroups = groups.filter((group) => group.title === 'Community wall photos')
    expect(wallGroups).toHaveLength(1)
    expect(wallGroups[0].items).toHaveLength(2)
  })
})
