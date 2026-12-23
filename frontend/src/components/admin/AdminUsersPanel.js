import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'next-i18next'

import { useAuth } from '../../context/AuthContext'
import { fetchAdminUsers, patchAdminUser } from '../../lib/usersAdminApi'

export default function AdminUsersPanel({ onError, onMessage }) {
  const { t } = useTranslation('common')
  const { user: actor } = useAuth()
  const [rows, setRows] = useState([])
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(() => {
    fetchAdminUsers()
      .then((data) => setRows(data))
      .catch(() => onError?.())
  }, [onError])

  useEffect(() => {
    load()
  }, [load])

  const toggle = async (row, field) => {
    setBusyId(row.id)
    try {
      await patchAdminUser(row.id, { [field]: !row[field] })
      onMessage?.(t('admin.usersSaved'))
      load()
    } catch (error) {
      const detail = error?.response?.data?.detail
      if (detail) onMessage?.(detail)
      else onError?.()
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="mt-6">
      <p className="max-w-3xl text-sm leading-6 text-zinc-400">{t('admin.usersLead')}</p>
      <div className="mt-6 overflow-x-auto rounded-3xl border border-white/10 bg-white/[0.03]">
        <table className="min-w-full text-left text-sm text-zinc-300">
          <thead className="border-b border-white/10 text-xs tracking-wide text-zinc-500">
            <tr>
              <th className="px-4 py-3">{t('admin.usersId')}</th>
              <th className="px-4 py-3">{t('admin.usersLogin')}</th>
              <th className="px-4 py-3">{t('admin.usersEmail')}</th>
              <th className="px-4 py-3">{t('admin.usersDisplayName')}</th>
              <th className="px-4 py-3">{t('admin.usersActive')}</th>
              <th className="px-4 py-3">{t('admin.usersSuperuser')}</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-b border-white/5">
                <td className="px-4 py-3">{row.id}</td>
                <td className="px-4 py-3">{row.username}</td>
                <td className="px-4 py-3">{row.email || '—'}</td>
                <td className="px-4 py-3">{row.display_name || '—'}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    disabled={busyId === row.id || row.id === actor?.id}
                    onClick={() => toggle(row, 'is_active')}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      row.is_active ? 'bg-emerald-500/20 text-emerald-200' : 'bg-zinc-500/20 text-zinc-400'
                    } disabled:opacity-50`}
                  >
                    {row.is_active ? t('admin.usersYes') : t('admin.usersNo')}
                  </button>
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    disabled={busyId === row.id}
                    onClick={() => toggle(row, 'is_superuser')}
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      row.is_superuser ? 'bg-rose-500/20 text-rose-200' : 'bg-zinc-500/20 text-zinc-400'
                    } disabled:opacity-50`}
                  >
                    {row.is_superuser ? t('admin.usersYes') : t('admin.usersNo')}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}