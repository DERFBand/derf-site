---
name: derf-issue-audit
description: >-
  Adversarial audit of a DERFBand/derf-site change in cycles to Double-CLEAN,
  using the full A–P + M,N,O,Q,R + **DS** angle catalog (X5-style completeness,
  derf-site techniques). Use before merge, after the worker opens a PR, or when
  asked «прогони аудит», «derf-issue-audit», «проверь PR», «полный аудит
  репозитория». When the diff touches
  concert promo or VK copy, read `brand/promo/` (e.g. `december-2026-reminders.md`,
  `assets/*-caption.txt`).
---

# Audit a derf-site change

**Resume:** read [gates.md](gates.md), then [angles.md](angles.md) (A–**P** + R + **DS**); before Double-CLEAN — [self-critique.md](self-critique.md).

Review like a hostile staff engineer: **Prosecutor → Advocate → Judge** per angle (orchestrator verifies every sustained claim in code). Report in Russian.

Inherits cycle discipline from adversarial change audit: hypothesis → verify → fix → re-prove → **Double-CLEAN** (two consecutive full passes, 0 new sustained, after base groups A–L and applicable conditional groups S–W unlock). **Min fix:** smallest diff per sustained finding.

Does **not** call Jira, Mattermost, GitLab MR, or corporate CoPilot. GitHub + local CI only.

## When to run

- After `derf-issue-worker` or feature work, **before** merge to `main`.
- Tree: branch or git worktree from `upstream/main`.
- PRs to `DERFBand/derf-site` `main`.
- **Full-repo sweep** (один виртуальный тикет на весь продукт): ветка от `upstream/main`; поверхность — корни из `docs/REPO_LAYOUT.md`; углы **DS** с раунда 1; proof с `DERF_LINT_MODE=full` (см. `gates.md`).

Read `.cursor/skills/derf-issue-learn/lessons.md` before round 1.

When the change includes `brand/promo/` captions, schedules, or outreach drafts, read `.cursor/skills/derf-promo-vk/SKILL.md` and the matching files there; check lessons on VK promo approval (**«согласовано»**) and publish-date versus concert-date.

When the diff touches `tools/upload_short/`, `brand/short-clips/`, or `.cursor/skills/derf-short-publish/`, read that skill and apply shorts lessons (owner approval, wave guards, `rejected-clips.jsonl`).

Read `.cursor/skills/derf-project-pipeline/SKILL.md` before exit: **agent merges and deploys** in-session — no manual handoff, no «watch» for the user.

## Hard rules

1. Subagent output is a **hypothesis** until you read cited lines or run the proof.
2. Never conclude from truncated logs (`tail` hiding failures).
3. Citations use the **audited tree absolute path**.
4. Do not widen scope beyond the change under review — **except** full-repo sweep (явный запрос): scope = product roots в `docs/REPO_LAYOUT.md`, не `.tmp/`.
5. Finding = action/input → wrong outcome (not «fragile»).
6. **Empirical beats argued** — pytest, smoke, parity, `npm test`/`build` when frontend touched.
7. Probes/mutations in `/tmp`; restore worktree after mutation tests.

## Proof set

Единая точка входа — **`./scripts/derf-audit/proof-product.sh`** (линтеры XL, pytest, smoke, frontend tests, build). Быстрый прогон: `--quick`. Детали: `scripts/derf-audit/README.md` и gates **Scripted proof**.

Дополнительно при смене каталога: `python scripts/verify_catalog_parity.py`.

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

Angle unlock schedule and A–L tables: **[angles.md](angles.md)**.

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

After AUDIT_PASS: **run** [project-pipeline.md](project-pipeline.md) (merge PR → deploy → close issue). Do not assign merge or deploy to the user; do not mention `derf-ticket-watch`.

## Related

- [angles.md](angles.md) — full catalog (включая **DS** — модули и директории)
- [docs/REPO_LAYOUT.md](../../../docs/REPO_LAYOUT.md) — каноническая карта деревьев
- [project-pipeline.md](project-pipeline.md) — automated shipping (no awaiting-merge)
- `derf-issue-worker` — implement
- `derf-issue-learn` — lessons.md inbox after misses