import { useTranslation } from 'next-i18next'

import { catalogFormSchema, CATALOG_FORM_LOCALES } from '../../lib/catalogFormSchemas'
import {
  cloneFormValue,
  datetimeLocalToIso,
  emptyObject,
  toDatetimeLocalValue,
} from '../../lib/catalogFormUtils'

const inputClass =
  'mt-1 w-full rounded-2xl border border-white/10 bg-black/30 px-3 py-2 text-sm text-zinc-100'

function setNested(update, key, nextValue) {
  update((current) => {
    const copy = cloneFormValue(current)
    copy[key] = nextValue
    return copy
  })
}

function StringMapEditor({ label, value, onChange }) {
  const { t } = useTranslation('common')
  const entries = Object.entries(emptyObject(value))

  const setEntry = (index, part, fieldValue) => {
    const next = entries.map((row, i) => (i === index ? [...row] : row))
    if (!next[index]) next[index] = ['', '']
    next[index][part === 'key' ? 0 : 1] = fieldValue
    onChange(Object.fromEntries(next.filter(([key]) => key)))
  }

  const addRow = () => onChange({ ...emptyObject(value), [`key_${Date.now()}`]: '' })

  const removeRow = (key) => {
    const next = { ...emptyObject(value) }
    delete next[key]
    onChange(next)
  }

  return (
    <fieldset className="mt-4 rounded-2xl border border-white/10 p-3">
      <legend className="px-1 text-xs font-semibold text-zinc-400">{label}</legend>
      <ul className="space-y-2">
        {entries.map(([key, val], index) => (
          <li key={`${index}-${key}`} className="flex flex-wrap gap-2">
            <input
              type="text"
              value={key}
              onChange={(event) => setEntry(index, 'key', event.target.value)}
              placeholder={t('admin.catalogMapKey')}
              className={`${inputClass} min-w-[6rem] flex-1`}
            />
            <input
              type="text"
              value={val}
              onChange={(event) => setEntry(index, 'value', event.target.value)}
              placeholder={t('admin.catalogMapValue')}
              className={`${inputClass} min-w-[8rem] flex-[2]`}
            />
            <button
              type="button"
              onClick={() => removeRow(key)}
              className="rounded-full border border-white/10 px-3 py-2 text-xs text-zinc-300"
            >
              {t('admin.catalogMapRemove')}
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={addRow}
        className="mt-2 rounded-full border border-white/10 px-3 py-1 text-xs text-zinc-300"
      >
        {t('admin.catalogMapAdd')}
      </button>
    </fieldset>
  )
}

function TranslationsEditor({ label, value, fields, onChange }) {
  const { t } = useTranslation('common')
  const map = emptyObject(value)

  const setField = (locale, field, fieldValue) => {
    const next = cloneFormValue(map)
    next[locale] = { ...emptyObject(next[locale]), [field]: fieldValue }
    onChange(next)
  }

  return (
    <fieldset className="mt-4 rounded-2xl border border-white/10 p-3">
      <legend className="px-1 text-xs font-semibold text-zinc-400">{label}</legend>
      <div className="space-y-4">
        {CATALOG_FORM_LOCALES.map((locale) => (
          <div key={locale} className="rounded-xl bg-white/[0.02] p-3">
            <p className="text-xs font-semibold text-zinc-400">{locale}</p>
            {fields.map((field) => (
              <label key={`${locale}-${field}`} className="mt-2 block text-sm text-zinc-300">
                <span>{t(`admin.catalogField.${field}`)}</span>
                <input
                  type="text"
                  value={map[locale]?.[field] || ''}
                  onChange={(event) => setField(locale, field, event.target.value)}
                  className={inputClass}
                />
              </label>
            ))}
          </div>
        ))}
      </div>
    </fieldset>
  )
}

function ScalarField({ field, value, onChange }) {
  const { t } = useTranslation('common')
  const label = t(`admin.catalogField.${field.key}`)

  if (field.type === 'checkbox') {
    return (
      <label className="mt-3 flex items-center gap-2 text-sm text-zinc-300">
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(event) => onChange(event.target.checked)}
          className="h-4 w-4 rounded border-white/20"
        />
        <span>{label}</span>
      </label>
    )
  }

  if (field.type === 'textarea') {
    return (
      <label className="mt-3 block text-sm text-zinc-300">
        <span>
          {label}
          {field.required ? ' *' : ''}
        </span>
        <textarea
          value={value ?? ''}
          onChange={(event) => onChange(event.target.value)}
          rows={field.key === 'lyrics' ? 8 : 4}
          className={inputClass}
        />
      </label>
    )
  }

  if (field.type === 'select') {
    return (
      <label className="mt-3 block text-sm text-zinc-300">
        <span>
          {label}
          {field.required ? ' *' : ''}
        </span>
        <select value={value ?? field.options[0]} onChange={(event) => onChange(event.target.value)} className={inputClass}>
          {field.options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
    )
  }

  if (field.type === 'datetime') {
    return (
      <label className="mt-3 block text-sm text-zinc-300">
        <span>
          {label}
          {field.required ? ' *' : ''}
        </span>
        <input
          type="datetime-local"
          value={toDatetimeLocalValue(value)}
          onChange={(event) => onChange(datetimeLocalToIso(event.target.value))}
          className={inputClass}
        />
      </label>
    )
  }

  if (field.type === 'number') {
    return (
      <label className="mt-3 block text-sm text-zinc-300">
        <span>{label}</span>
        <input
          type="number"
          value={value ?? 0}
          onChange={(event) => onChange(Number(event.target.value))}
          className={inputClass}
        />
      </label>
    )
  }

  return (
    <label className="mt-3 block text-sm text-zinc-300">
      <span>
        {label}
        {field.required ? ' *' : ''}
      </span>
      <input type="text" value={value ?? ''} onChange={(event) => onChange(event.target.value)} className={inputClass} />
    </label>
  )
}

export default function CatalogFormEditor({ resource, value, onChange }) {
  const { t } = useTranslation('common')
  const schema = catalogFormSchema(resource)
  const form = value || {}

  const update = (updater) => {
    if (typeof updater === 'function') {
      onChange(updater(form))
      return
    }
    onChange(updater)
  }

  return (
    <div className="max-h-[32rem] overflow-y-auto pr-1">
      {schema.map((field) => {
        if (field.type === 'stringMap') {
          return (
            <StringMapEditor
              key={field.key}
              label={t(`admin.catalogField.${field.key}`)}
              value={form[field.key]}
              onChange={(next) => setNested(update, field.key, next)}
            />
          )
        }
        if (field.type === 'translations') {
          return (
            <TranslationsEditor
              key={field.key}
              label={t(`admin.catalogField.${field.key}`)}
              value={form[field.key]}
              fields={field.fields}
              onChange={(next) => setNested(update, field.key, next)}
            />
          )
        }
        return (
          <ScalarField
            key={field.key}
            field={field}
            value={form[field.key]}
            onChange={(next) => setNested(update, field.key, next)}
          />
        )
      })}
    </div>
  )
}

export function validateCatalogForm(resource, value) {
  const schema = catalogFormSchema(resource)
  const missing = schema
    .filter((field) => field.required)
    .filter((field) => {
      const v = value?.[field.key]
      return v === undefined || v === null || v === ''
    })
    .map((field) => field.key)
  return missing
}