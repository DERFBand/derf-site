---
name: derf-issue-audit
description: >-
  Adversarial audit of a DERFBand/derf-site change (working tree, branch, or pull request)
  in cycles until verified findings converge to zero. Use before merge, after the worker
  opens a pull request, or when asked to «прогони аудит», «derf-issue-audit», or «проверь PR».
---

# Audit a derf-site change

Review the change the way a hostile staff engineer would: concrete failure modes, proofs
that can be executed, fixes only after verification. Report in Russian.

This skill inherits the **cycle discipline** and **finding bar** from generic adversarial
change audit practice (hypothesis → verify → fix → re-prove). It does **not** call external
ticket systems, chat products, or foreign CI beyond what this repository already defines.

## When to run

- After `derf-issue-worker` (or any feature work) and **before** merge to `main`.
- On a clean tree: branch checkout or dedicated git worktree from `upstream/main`.
- On pull requests targeting `DERFBand/derf-site` `main`.

Workers run the audit; they do not merge, deploy, or close GitHub issues.

## Hard rules

1. **A finding is a hypothesis** until you read the cited lines (or run the proof) yourself.
2. **Never conclude from truncated command output** (`tail` hiding a second failure).
3. **Line numbers and paths** refer to the tree under audit; state its absolute path in the report.
4. **Do not widen scope** — fix defects in the change, not neighbouring tickets.
5. **Each finding names**: input or action → wrong outcome (not «looks fragile»).
6. **Empirical beats argued** — run pytest, smoke, or a minimal repro script when possible.
7. **Subagents and probes** do not commit secrets; mutation probes use copies under `/tmp`, not the audited tree without restore.

## Proof set (this repository)

Run from `backend/` unless only the frontend changed:

| Step | Command | When required |
|------|---------|----------------|
| Unit/integration tests | `pytest -q` | Any backend change |
| Seed + smoke | `DATABASE_URL=sqlite+aiosqlite:///./ci-smoke.db MEDIA_ROOT=./media STATIC_ROOT=./static python seed_default_data.py && DATABASE_URL=... python smoke_test.py` | Catalogue, crud, main, smoke |
| Parity (catalogue JSON) | `python scripts/verify_catalog_parity.py` | Changes under `backend/catalog/` or seed paths |
| Frontend tests + build | `npm run test:coverage -- --runInBand` and `npm run build` in `frontend/` | Frontend changes |

Match `.github/workflows/ci.yml` on `main`.

Python **3.11** is the CI reference version.

## Already-decided list (brief)

Before fan-out, write a short brief (mental or in `/tmp`) with:

- Absolute worktree path.
- What the change is for (one paragraph).
- Design choices that are **settled** unless new evidence proves them wrong (e.g. JSON remains bootstrap, admin API is superuser-only, public GET routes stay stable).
- Environmental facts agents must not re-report as defects (e.g. missing gallery JPEGs when `frontend/public` was not checked out).

Invite challenge only with **new** evidence, not preference.

## Angle roster (minimum per cycle)

Use every row that applies; add angles the change earns (oauth, websockets, analytics, forum).

| Angle | Decisive technique |
|-------|-------------------|
| Admin auth | Grep every new write route for `get_current_superuser` or equivalent; try unauthenticated and non-superuser clients. |
| Public contract | List changed response shapes on `/api/v1/*` GET used by the site; ensure no silent field loss. |
| Catalogue idempotency | Run import/bootstrap twice; counts and fingerprints stable; reseed tests in `test_seeded_content_api.py` still pass. |
| Event/media upsert logic | Trace match keys (`source_url`, day bounds, slug, URL); one duplicate and one reseed scenario from tests or JSON. |
| Blast radius | Grep callers of changed functions across `backend/app`. |
| Test quality | If new behaviour lacks a test, state the repro; optionally break one line in a copy and check pytest catches it. |
| Cold reader | Read `backend/docs/*.md` and new module layout once; note anything a new maintainer could not operate. |

Optional parallel subagents (Task tool): one angle each, **read-only** brief pointing at the worktree path.

## The cycle

Repeat until a cycle yields **no verified findings**:

1. **Brief** — scope, already-decided list, proof baseline.
2. **Fan out** — angles above (parallel subagents when useful).
3. **Adjudicate** — reject unverified claims; note contradictions.
4. **Fix** — minimal diff only for verified defects; ask the developer before design forks.
5. **Re-prove** — full proof set for touched areas.
6. **Re-audit** — next cycle targets **only** what fixes changed; do not re-litigate rejected items.

Track finding counts per cycle, e.g. `3 → 1 → 0`. Flat or rising counts after two cycles → report a structural risk.

## Reporting

Deliver one report (Russian):

1. Audit path, cycle count, finding trend.
2. Verified defects and fixes (grouped by theme, not by cycle).
3. Rejected hypotheses and why.
4. Proof commands run and results.
5. Out of scope (deliberately not touched).
6. Open questions for the developer (decisions, not chore lists).

If the audit passes with fixes applied on the branch, state **AUDIT_PASS** and the commit or PR URL.

## Relation to other skills

- `derf-issue-worker` — implements; this skill gates merge quality.
- `derf-issue-learn` — inbox notes when the audit or CI proved the bar missed something; do not weaken this skill from a single nit.