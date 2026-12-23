import { useEffect, useState } from 'react'
import { useTranslation } from 'next-i18next'

import { api } from '../../lib/api'
import { fetchMediaList } from '../../lib/contentApi'
import { sortMedia } from '../../lib/mediaOrder'
import { galleryImageSrc } from '../../lib/mediaUrl'

export default function AdminPhotosPanel({ lang, onError }) {
  const { t } = useTranslation('common')
  const [items, setItems] = useState([])
  const [savingId, setSavingId] = useState(null)

  useEffect(() => {
    let cancelled = false
    fetchMediaList({ lang })
      .then((data) => {
        if (!cancelled) setItems(sortMedia(data).filter((item) => item.media_type === 'photo'))
      })
      .catch(() => {
        if (!cancelled) onError?.()
      })
    return () => { cancelled = true }
  }, [lang, onError])

  const saveItem = async (item, patch) => {
    setSavingId(item.id)
    try {
      const { data } = await api.patch(`/api/v1/media/${item.id}`, patch)
      setItems((current) => current.map((entry) => (entry.id === item.id ? { ...entry, ...data } : entry)))
    } catch {
      onError?.()
    } finally {
      setSavingId(null)
    }
  }

  const upload = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const file = form.file.files[0]
    if (!file) return
    const body = new FormData()
    body.append('file', file)
    body.append('media_type', 'photo')
    body.append('title', form.title.value)
    body.append('caption', form.caption.value)
    setSavingId('upload')
    try {
      const { data } = await api.post('/api/v1/media/upload', body, {
        headers: { 'Content-Type': undefined },
      })
      setItems((current) => sortMedia([data, ...current]))
      form.reset()
    } catch {
      onError?.()
    } finally {
      setSavingId(null)
    }
  }

  return (
    <>
      <form className="mt-8 grid gap-3 rounded-3xl border border-white/10 bg-white/[0.03] p-6 md:grid-cols-[1fr_1fr_auto]" onSubmit={upload}>
        <input name="title" required placeholder={t('admin.title')} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white" />
        <input name="caption" placeholder={t('admin.caption')} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white" />
        <input name="file" type="file" accept="image/*" required className="text-sm text-zinc-300" />
        <button type="submit" disabled={savingId === 'upload'} className="rounded-full bg-gradient-to-r from-red-600 to-rose-700 px-5 py-3 text-sm font-semibold text-white disabled:opacity-60 md:col-span-3 md:justify-self-start">
          {t('admin.upload')}
        </button>
      </form>

      <div className="mt-8 space-y-4">
        {items.map((item) => (
          <article key={item.id} className="grid gap-4 rounded-3xl border border-white/10 bg-white/[0.03] p-4 md:grid-cols-[7rem_1fr]">
            <img src={galleryImageSrc(item) || undefined} alt={item.title || ''} className="h-28 w-28 rounded-2xl object-cover" />
            <form
              className="grid gap-3 md:grid-cols-[1fr_1fr_auto]"
              onSubmit={(event) => {
                event.preventDefault()
                const form = event.currentTarget
                saveItem(item, {
                  title: form.title.value,
                  caption: form.caption.value,
                  is_featured: form.featured.checked,
                })
              }}
            >
              <input name="title" defaultValue={item.title || ''} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white" />
              <input name="caption" defaultValue={item.caption || ''} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-white" />
              <label className="flex items-center gap-2 text-sm text-zinc-300">
                <input name="featured" type="checkbox" defaultChecked={Boolean(item.is_featured)} />
                {t('admin.featured')}
              </label>
              <button type="submit" disabled={savingId === item.id} className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100 disabled:opacity-60 md:col-span-3 md:justify-self-start">
                {t('admin.save')}
              </button>
            </form>
          </article>
        ))}
      </div>
    </>
  )
}