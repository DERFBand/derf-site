# derf-site — agent ships (no manual handoff)

Canonical: `.cursor/skills/derf-project-pipeline/SKILL.md`.

No user «awaiting-merge» and no «watch» step in chat. After AUDIT_PASS + green CI, the agent merges the PR, runs `deploy/derfband.sh`, and closes the issue when applicable — in the same workflow, without telling the user to merge or deploy manually.