const FILL_IMAGE_CLASS = 'h-full w-full object-contain'
const SHOW_IMAGE_CLASS = {
  natural: 'mx-auto h-auto w-full object-contain',
  square: FILL_IMAGE_CLASS,
  card: FILL_IMAGE_CLASS,
}

export default function ShowImage({ src, alt, className, layout = 'natural' }) {
  const image = (
    <img
      src={src}
      alt={alt}
      className={[SHOW_IMAGE_CLASS[layout], className].filter(Boolean).join(' ')}
    />
  )
  if (layout !== 'square') return image
  return (
    <div className="aspect-square bg-gradient-to-br from-zinc-900 via-zinc-950 to-black">
      {image}
    </div>
  )
}
