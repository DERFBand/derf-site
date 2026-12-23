# derf-site — automated shipping

Same text as `.cursor/skills/derf-project-pipeline/SKILL.md`. Agents read the Cursor skill path in checkout.

In this repository there is **no** manual «awaiting-merge» step for the user in chat. `derf-ticket-watch` merges green PRs, runs `deploy/derfband.sh`, and closes issues. After AUDIT_PASS, cite the PR URL and note automatic shipping — do not assign merge/deploy to the user unless watch/runner failed.