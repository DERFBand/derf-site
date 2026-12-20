const PRESS_PICTURE_CLASS = {
  card: 'h-auto w-full',
  thumbnail: 'h-20 w-auto max-w-full shrink-0 rounded-xl object-contain',
}

export default function PressPicture({ imageUrl, title, layout = 'card' }) {
  if (!imageUrl) return null
  return (
    <img
      src={imageUrl}
      alt={title || ''}
      className={PRESS_PICTURE_CLASS[layout]}
    />
  )
}
