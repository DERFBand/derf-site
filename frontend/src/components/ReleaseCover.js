export default function ReleaseCover({ src, alt }) {
  return (
    <div className="aspect-square bg-gradient-to-br from-zinc-900 via-zinc-950 to-black">
      {src ? <img src={src} alt={alt} className="h-full w-full object-contain" /> : null}
    </div>
  )
}
