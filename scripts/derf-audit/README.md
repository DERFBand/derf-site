# derf-audit — scripted proof for agents

| Script | Purpose |
| --- | --- |
| `check-suppressions.sh` | XL1 — no new noqa / eslint-disable / type: ignore in diff |
| `lint-all.sh` | Ruff, mypy, pylint, bandit, ESLint, Biome |
| `proof-product.sh` | Linters + pytest + smoke + frontend tests (+ build) |

Env: `DERF_LINT_MODE=changed|full`, `DERF_AUDIT_BASE=origin/main`, `DERF_PYTHON=python3.11`.

```bash
DERF_PYTHON=python3.11 ./scripts/derf-audit/proof-product.sh --quick
```
