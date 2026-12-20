const AUTHOR_KEYS = {
  'Alexey Dobrov': 'music.authors.alexeyDobrov',
  'Andrey Filippov': 'music.authors.andreyFilippov',
}

/** Localise a catalogue author name when the site ships a key for it. */
export function authorLabel(author, t) {
  if (!author) return null
  const key = AUTHOR_KEYS[author]
  return key ? t(key) : author
}