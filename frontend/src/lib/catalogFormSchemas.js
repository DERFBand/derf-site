/** Field metadata for catalogue admin forms (aligned with backend catalog_admin schemas). */

export const CATALOG_FORM_LOCALES = ['en', 'ru', 'de', 'fr']

export const CATALOG_FIELD_SCHEMAS = {
  events: [
    { key: 'title', type: 'text', required: true },
    { key: 'venue', type: 'text' },
    { key: 'city', type: 'text' },
    { key: 'start_at', type: 'datetime', required: true },
    { key: 'ticket_url', type: 'text' },
    { key: 'source_url', type: 'text' },
    { key: 'image_url', type: 'text' },
    { key: 'is_cancelled', type: 'checkbox' },
    {
      key: 'translations',
      type: 'translations',
      fields: ['title', 'description', 'venue', 'city'],
    },
  ],
  songs: [
    { key: 'slug', type: 'text', required: true },
    { key: 'title', type: 'text', required: true },
    { key: 'language', type: 'text' },
    { key: 'author', type: 'text' },
    { key: 'year_label', type: 'text' },
    { key: 'source_url', type: 'text' },
    { key: 'playback_url', type: 'text' },
    { key: 'duration', type: 'text' },
    { key: 'recording_credit', type: 'text' },
    { key: 'image_url', type: 'text' },
    { key: 'sort_order', type: 'number' },
    { key: 'is_live', type: 'checkbox' },
    { key: 'lyrics', type: 'textarea' },
  ],
  releases: [
    { key: 'slug', type: 'text', required: true },
    { key: 'title', type: 'text', required: true },
    { key: 'external_url', type: 'text' },
    { key: 'playback_url', type: 'text' },
    { key: 'cover_url', type: 'text' },
    { key: 'release_date', type: 'datetime' },
    { key: 'sort_order', type: 'number' },
    { key: 'descriptions', type: 'stringMap' },
    { key: 'streaming_urls', type: 'stringMap' },
  ],
  press: [
    { key: 'url', type: 'text', required: true },
    {
      key: 'kind',
      type: 'select',
      options: ['article', 'video', 'interview', 'review'],
    },
    { key: 'source', type: 'text' },
    { key: 'published_at', type: 'datetime' },
    { key: 'image_url', type: 'text' },
    {
      key: 'translations',
      type: 'translations',
      fields: ['title', 'description', 'venue', 'city'],
    },
  ],
  media: [
    {
      key: 'media_type',
      type: 'select',
      options: ['photo', 'video'],
      required: true,
    },
    { key: 'source', type: 'text' },
    { key: 'source_id', type: 'text' },
    { key: 'url', type: 'text', required: true },
    { key: 'thumbnail_url', type: 'text' },
    { key: 'title', type: 'text' },
    { key: 'alt_text', type: 'text' },
    { key: 'caption', type: 'text' },
    { key: 'lang', type: 'text' },
    { key: 'is_featured', type: 'checkbox' },
    { key: 'captions', type: 'stringMap' },
    { key: 'titles', type: 'stringMap' },
  ],
  'site-links': [
    { key: 'key', type: 'text', required: true },
    { key: 'label', type: 'text', required: true },
    { key: 'url', type: 'text', required: true },
    { key: 'sort_order', type: 'number' },
    { key: 'is_active', type: 'checkbox' },
  ],
  'site-settings': [
    { key: 'key', type: 'text', required: true },
    { key: 'lang', type: 'text' },
    { key: 'value', type: 'textarea', required: true },
    { key: 'is_active', type: 'checkbox' },
  ],
}

export function catalogFormSchema(resource) {
  return CATALOG_FIELD_SCHEMAS[resource] || []
}