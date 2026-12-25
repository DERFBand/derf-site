/**
 * Jest entry point. Keep behaviour aligned with frontend/scripts/prerender-plan.mjs (Node prerender).
 */
export {
  computeCatalogDigest,
  hubUrlPaths,
  isHubUrlPath,
  mirrorPath,
  planPrerenderPaths,
  snapshotExists,
} from '../../scripts/prerender-plan.mjs'