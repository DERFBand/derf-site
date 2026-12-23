import { useCallback, useEffect, useState } from 'react'
import { useTranslation } from 'next-i18next'

import {
  CATALOG_RESOURCE_LABELS,
  catalogRowLabel,
  createCatalogItem,
  deleteCatalogItem,
  fetchCatalogItem,
  fetchCatalogItems,
  fetchCatalogResources,
  importCatalogFromJson,
  newCatalogItemTemplate,
  updateCatalogItem,
} from '../../lib/catalogAdminApi'
import { cloneFormValue } from '../../lib/catalogFormUtils'
import CatalogFormEditor, { validateCatalogForm } from './CatalogFormEditor'

function stripServerFields(body) {
  const copy = { ...body }
  delete copy.id
  delete copy.uploaded_at
  return copy
}

export default function AdminCatalogPanel({ onError, onMessage }) {
  const { t } = useTranslation('common')
  const [resources, setResources] = useState([])
  const [resource, setResource] = useState('events')
  const [rows, setRows] = useState([])
  const [selectedId, setSelectedId] = useState(null)
  const [formValue, setFormValue] = useState({})
  const [advancedJson, setAdvancedJson] = useState(false)
  const [editor, setEditor] = useState('{}')
  const [busy, setBusy] = useState(false)
  const [parseError, setParseError] = useState('')

  const loadRows = useCallback(() => {
    fetchCatalogItems(resource)
      .then((data) => setRows(data))
      .catch(() => onError?.())
  }, [resource, onError])

  useEffect(() => {
    fetchCatalogResources()
      .then((names) => {
        setResources(names)
        if (names.length && !names.includes(resource)) setResource(names[0])
      })
      .catch(() => onError?.())
  }, [onError, resource])

  const resetEditor = useCallback((payload) => {
    setFormValue(cloneFormValue(payload))
    setEditor(JSON.stringify(payload, null, 2))
    setParseError('')
  }, [])

  useEffect(() => {
    loadRows()
    setSelectedId(null)
    resetEditor(newCatalogItemTemplate(resource))
  }, [resource, loadRows, resetEditor])

  const openRow = async (itemId) => {
    setBusy(true)
    setParseError('')
    try {
      const item = await fetchCatalogItem(resource, itemId)
      setSelectedId(itemId)
      resetEditor(stripServerFields(item))
    } catch {
      onError?.()
    } finally {
      setBusy(false)
    }
  }

  const startCreate = () => {
    setSelectedId(null)
    resetEditor(newCatalogItemTemplate(resource))
  }

  const toggleAdvanced = () => {
    if (!advancedJson) {
      setEditor(JSON.stringify(formValue, null, 2))
    } else {
      try {
        const parsed = JSON.parse(editor)
        setFormValue(cloneFormValue(parsed))
        setParseError('')
      } catch (error) {
        setParseError(error.message)
        return
      }
    }
    setAdvancedJson((current) => !current)
  }

  const payloadForSave = () => {
    if (advancedJson) {
      try {
        const payload = JSON.parse(editor)
        setParseError('')
        return payload
      } catch (error) {
        setParseError(error.message)
        return null
      }
    }
    const missing = validateCatalogForm(resource, formValue)
    if (missing.length) {
      setParseError(t('admin.catalogRequired', { fields: missing.join(', ') }))
      return null
    }
    return cloneFormValue(formValue)
  }

  const save = async () => {
    const payload = payloadForSave()
    if (!payload) return
    setBusy(true)
    try {
      if (selectedId) {
        await updateCatalogItem(resource, selectedId, payload)
        onMessage?.(t('admin.catalogSaved'))
      } else {
        const created = await createCatalogItem(resource, payload)
        setSelectedId(created.id)
        onMessage?.(t('admin.catalogCreated'))
      }
      loadRows()
    } catch (error) {
      const detail = error?.response?.data?.detail
      setParseError(typeof detail === 'string' ? detail : t('status.failed'))
      onError?.()
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    if (!selectedId) return
    if (!window.confirm(t('admin.catalogDeleteConfirm'))) return
    setBusy(true)
    try {
      await deleteCatalogItem(resource, selectedId)
      onMessage?.(t('admin.catalogDeleted'))
      startCreate()
      loadRows()
    } catch {
      onError?.()
    } finally {
      setBusy(false)
    }
  }

  const runImport = async () => {
    if (!window.confirm(t('admin.catalogImportConfirm'))) return
    setBusy(true)
    try {
      await importCatalogFromJson()
      onMessage?.(t('admin.catalogImported'))
      loadRows()
    } catch {
      onError?.()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-6">
      <p className="max-w-3xl text-sm leading-6 text-zinc-400">{t('admin.catalogLead')}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <label className="flex items-center gap-2 text-sm text-zinc-300">
          <span>{t('admin.catalogResource')}</span>
          <select
            value={resource}
            onChange={(event) => setResource(event.target.value)}
            className="rounded-2xl border border-white/10 bg-white/5 px-3 py-2 text-white"
          >
            {resources.map((name) => (
              <option key={name} value={name}>
                {CATALOG_RESOURCE_LABELS[name] || name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={startCreate} className="rounded-full border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-zinc-100">
          {t('admin.catalogNew')}
        </button>
        <button type="button" onClick={runImport} disabled={busy} className="rounded-full border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-sm font-semibold text-amber-100 disabled:opacity-60">
          {t('admin.catalogImport')}
        </button>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
        <div className="max-h-[32rem] overflow-y-auto rounded-3xl border border-white/10 bg-white/[0.03] p-4">
          <ul className="space-y-2">
            {rows.map((row) => (
              <li key={row.id}>
                <button
                  type="button"
                  onClick={() => openRow(row.id)}
                  className={`w-full rounded-2xl px-3 py-2 text-left text-sm ${
                    selectedId === row.id ? 'bg-white/10 text-white' : 'text-zinc-300 hover:bg-white/5'
                  }`}
                >
                  <span className="text-zinc-500">#{row.id}</span> {catalogRowLabel(resource, row)}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-3xl border border-white/10 bg-white/[0.03] p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-semibold text-zinc-500">
              {advancedJson ? t('admin.catalogModeJson') : t('admin.catalogModeForm')}
            </p>
            <button
              type="button"
              onClick={toggleAdvanced}
              className="rounded-full border border-white/10 px-3 py-1 text-xs text-zinc-300"
            >
              {advancedJson ? t('admin.catalogUseForm') : t('admin.catalogUseJson')}
            </button>
          </div>
          {advancedJson ? (
            <textarea
              value={editor}
              onChange={(event) => setEditor(event.target.value)}
              rows={18}
              className="w-full rounded-2xl border border-white/10 bg-black/30 px-3 py-2 font-mono text-xs text-zinc-100"
              spellCheck={false}
            />
          ) : (
            <CatalogFormEditor resource={resource} value={formValue} onChange={setFormValue} />
          )}
          {parseError ? <p className="mt-2 text-sm text-red-300">{parseError}</p> : null}
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={save}
              disabled={busy}
              className="rounded-full bg-gradient-to-r from-red-600 to-rose-700 px-5 py-2 text-sm font-semibold text-white disabled:opacity-60"
            >
              {selectedId ? t('admin.save') : t('admin.catalogCreate')}
            </button>
            {selectedId ? (
              <button
                type="button"
                onClick={remove}
                disabled={busy}
                className="rounded-full border border-red-500/40 px-5 py-2 text-sm font-semibold text-red-200 disabled:opacity-60"
              >
                {t('admin.catalogDelete')}
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}