---
name: derf-issue-audit
description: >-
  Adversarial audit of a DERFBand/derf-site change in cycles to Double-CLEAN,
  using the full A–L angle catalog (X5-style completeness, derf-site techniques).
  Use before merge, after the worker opens a PR, or when asked «прогони аудит»,
  «derf-issue-audit», «проверь PR».
---

# Audit a derf-site change

**Resume:** read [issue-audit-gates.md](issue-audit-gates.md), then [issue-audit-angles.md](issue-audit-angles.md) (A–**P** + R); before Double-CLEAN — [issue-audit-self-critique.md](issue-audit-self-critique.md).

Review like a hostile staff engineer: **Prosecutor → Advocate → Judge** per angle (orchestrator verifies every sustained claim in code). Report in Russian.

Inherits cycle discipline from adversarial change audit: hypothesis → verify → fix → re-prove → **Double-CLEAN** (two consecutive full passes, 0 new sustained, after all angle groups A–L unlocked). **Min fix:** smallest diff per sustained finding.

Does **not** call Jira, Mattermost, GitLab MR, or corporate CoPilot. GitHub + local CI only.

## When to run

- After `derf-issue-worker` or feature work, **before** merge to `main`.
- Tree: branch or git worktree from `upstream/main`.
- PRs to `DERFBand/derf-site` `main`.

Read `.cursor/skills/derf-issue-learn/lessons.md` before round 1.

Read `.cursor/skills/derf-project-pipeline/SKILL.md` before exit: **no manual awaiting-merge** handoff to the user (merge/deploy/close are automatic via `derf-ticket-watch`).

## Hard rules

1. Subagent output is a **hypothesis** until you read cited lines or run the proof.
2. Never conclude from truncated logs (`tail` hiding failures).
3. Citations use the **audited tree absolute path**.
4. Do not widen scope beyond the change under review.
5. Finding = action/input → wrong outcome (not «fragile»).
6. **Empirical beats argued** — pytest, smoke, parity, `npm test`/`build` when frontend touched.
7. Probes/mutations in `/tmp`; restore worktree after mutation tests.

## Proof set

| Step | Command |
|------|---------|
| Backend tests | `cd backend && pytest -q` |
| Seed + smoke | `seed_default_data.py` then `smoke_test.py` (see CI env vars in `.github/workflows/ci.yml`) |
| Catalogue parity | `python scripts/verify_catalog_parity.py` when `backend/catalog/` or seed paths change |
| Frontend | `npm run test:coverage -- --runInBand` and `npm run build` in `frontend/` |

Python **3.11** matches CI.

## Already-decided brief

Before round 1, record:

- Worktree path; PR/issue intent.
- Settled design (challenge only with new evidence).
- Environment noise (missing `frontend/public` assets, broken local venv).

## Cycle (mandatory)

```
Round N:
  1. Evidence — plan/issue + git diff; from R2 include fix diff
  2. Active angles = prior ∪ NEW (see unlock table in angles.md)
  3. Per angle: Prosecutor → Advocate → Judge (one line verdict + file:line if sustained)
  4. Fix sustained in same run when minimal; re-run proof set
  5. Write .tmp/adversarial/ROUNDN_VERDICT.md (or /tmp/derf-audit-ROUNDN.md) before ending turn
  6. Round N+1 until Double-CLEAN
```

**Forbidden:** stopping after one zero round; reporting CLEAN without per-angle lines; «pytest green» without angle matrix.

Angle unlock schedule and A–L tables: **[issue-audit-angles.md](issue-audit-angles.md)**.

**Every full round** (after round 2): **H14** (delete & re-prove excess code), **G8** (mutation), **G9** (fewer tests, same coverage), **H1/H15** (DRY/SOLID), plus **coverage pressure** self-hunt — see angles file.

Optional: parallel Task subagents, one angle id each, read-only, same worktree path in brief.

## Reporting (Russian)

1. Path, round count, finding trend (`3 → 1 → 0`).
2. Sustained fixes by theme.
3. Rejected accusations.
4. Proofs executed.
5. Out of scope.
6. Developer decisions only as questions.

**AUDIT_PASS** only after Double-CLEAN + proof set green; cite PR URL or commit.

After AUDIT_PASS: state that **`derf-ticket-watch` ships automatically** (merge → deploy → close). Do not assign merge or VPS deploy to the user unless watch/runner already failed (see [project-pipeline.md](project-pipeline.md)).

## Related

- [issue-audit-angles.md](issue-audit-angles.md) — full catalog
- [project-pipeline.md](project-pipeline.md) — automated shipping (no awaiting-merge)
- `derf-issue-worker` — implement
- `derf-issue-learn` — lessons.md inbox after misses