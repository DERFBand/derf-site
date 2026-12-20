const PRESS_PICTURE_CLASS = {
  card: 'h-full w-full object-contain',
  thumbnail: 'h-20 w-auto max-w-full shrink-0 rounded-xl object-contain',
}

const PRESS_CARD_FRAME_CLASS = 'aspect-square bg-black'

export default function PressPicture({ imageUrl, title, layout = 'card' }) {
  if (!imageUrl) return null
  const picture = (
    <img
      src={imageUrl}
      alt={title || ''}
      className={PRESS_PICTURE_CLASS[layout]}
    />
  )
  if (layout === 'thumbnail') return picture
  return <div className={PRESS_CARD_FRAME_CLASS}>{picture}</div>
}
