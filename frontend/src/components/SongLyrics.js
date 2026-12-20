export default function SongLyrics({ lyrics }) {
  if (!lyrics || !String(lyrics).trim()) {
    return null
  }

  return (
    <div className="whitespace-pre-wrap text-sm leading-6 text-zinc-300">
      {lyrics}
    </div>
  )
}
