const SONG_STILL_CLASS = {
  card: 'h-auto w-full object-contain',
  thumbnail: 'h-12 w-auto max-w-full shrink-0 rounded-xl object-contain',
}

export default function SongStill({ src, alt, layout = 'card' }) {
  return (
    <img
      src={src}
      alt={alt}
      className={SONG_STILL_CLASS[layout]}
    />
  )
}
