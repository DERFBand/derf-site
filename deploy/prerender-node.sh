# Node.js selection for Playwright prerender (sourced by deploy/derfband.sh).
PRERENDER_MIN_NODE_MAJOR="${PRERENDER_MIN_NODE_MAJOR:-20}"

node_major_version() {
  local bin="$1"
  "$bin" -p 'process.versions.node.split(".")[0]' 2>/dev/null | tr -d '[:space:]'
}

node_meets_prerender_minimum() {
  local bin="$1"
  local major
  major="$(node_major_version "$bin")"
  [[ -n "${major}" && "${major}" -ge "${PRERENDER_MIN_NODE_MAJOR}" ]]
}

# Print the Node binary to use for prerender (stdout). Prefer Node 20+ when the
# default ``node`` is older (for example Node 18 on the VPS with ``node20`` from NodeSource).
select_prerender_node() {
  local candidate bin
  if [[ -n "${PRERENDER_NODE:-}" ]]; then
    echo "${PRERENDER_NODE}"
    return 0
  fi
  local -a candidates=(node node20 nodejs)
  for candidate in "${candidates[@]}"; do
    bin="$(command -v "${candidate}" 2>/dev/null || true)"
    [[ -z "${bin}" ]] && continue
    if node_meets_prerender_minimum "${bin}"; then
      echo "${bin}"
      return 0
    fi
  done
  bin="$(command -v node 2>/dev/null || command -v nodejs 2>/dev/null || true)"
  if [[ -n "${bin}" ]]; then
    echo "${bin}"
    return 0
  fi
  return 1
}

prerender_node_path_prefix() {
  local bin="$1"
  dirname "${bin}"
}