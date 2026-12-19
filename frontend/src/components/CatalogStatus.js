export default function CatalogStatus({ loading, failed, empty, loadingLabel, failedLabel, emptyLabel }) {
  if (failed) return <p className="text-sm text-zinc-400">{failedLabel}</p>
  if (loading) return <p className="text-sm text-zinc-500">{loadingLabel}</p>
  if (empty) return <p className="text-sm text-zinc-400">{emptyLabel}</p>
  return null
}
