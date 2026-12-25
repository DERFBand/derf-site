---
name: derf-issue-learn-fold
description: >-
  Watcher session: fold derf-issue-learn inbox notes into lessons.md and patch
  worker/audit/runner skills. Use when many issue-*.md pile up or after a sprint
  of platform + code runs.
---

# Fold inbox → lessons → skills

The **issue worker** writes inbox only. This skill is for a **dedicated fold pass** (human or agent), not every ticket.

## Inputs

- `.cursor/skills/derf-issue-learn/inbox/*.md`
- `.cursor/skills/derf-issue-learn/lessons.md`
- Worker / audit skills and `agents/derf-ticket-runner/bot/skills/issue-worker.md`, `issue-audit.md` when present

## Procedure

1. Read every inbox note not marked `folded`.
2. For each **Proposed rule**: accept only with real evidence (failed CI, audit finding, repeated miss). Skip «could be nicer».
3. Append accepted rules to `lessons.md` with issue id and date.
4. When the **same** rule appears from **two** issues, add one sentence to the owning skill (`derf-issue-worker`, `derf-issue-audit`, `derf-platform-worker`, `derf-short-publish`, etc.).
5. Mirror worker/audit changes into `agents/derf-ticket-runner/bot/skills/` when those files exist.
6. Mark inbox note `folded` at the top; do not delete notes.
7. Update `brand/AGENT-SKILLS-ROADMAP.md` only when a **new** skill directory is added.

## Do not

- Weaken the bar or delete existing lessons.
- Duplicate a rule already verbatim in a skill.
- Fold daily-shorts one-off waves into worker if `derf-short-publish` already owns them — link instead.

## Trigger

- User asks to fold lessons / clean inbox.
- After ticket-runner walk that notes missing inbox files.
- Before editing skills for a new domain (promo, deploy).

Parent skill: `.cursor/skills/derf-issue-learn/SKILL.md`.