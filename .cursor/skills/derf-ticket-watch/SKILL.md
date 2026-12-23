---
name: derf-ticket-watch
description: Watch DERFBand/derf-site for every unclosed GitHub issue, launch one worker subagent per issue that still has no pull request, merge a green issue pull request, deploy the site, and close the finished issue. Use when this conversation is asked to keep the issue queue moving.
---

# Watch the issue queue

The durable runner owns the watch. Chat subagents and a sleep loop inside this conversation abort when the turn changes. Do not launch `generalPurpose` workers from this conversation, and do not start a monitored shell loop here.

The runner lives in `/Users/alexey.dobrov/derf-site/agents/derf-ticket-runner`. `launchd` keeps `agent-sdk serve` alive and calls `walk_issues` every five minutes. New issues are implemented by local Grok Build agents. The runner starts each agent itself in an isolated clone. The agent does not wait for a person to confirm a prompt. This conversation may inspect the queue and repair the runner, but it does not become the worker host again.

Every tick sweeps the **whole** open-issue list. A ticket that was already open before this watch started is in scope, even when it is not in `launched`. Do not treat `launched` as a skip list.

State file: `/Users/alexey.dobrov/derf-site/.cursor/skills/derf-ticket-watch/state.json`

## One tick

1. Read `state.json`. If it is missing, start with empty `launched`, `merged`, and `closed`.
2. List **every** open issue on `DERFBand/derf-site` with `gh issue list --state open --limit 200`. The default page of 30 is not enough.
3. List open pull requests on `DERFBand/derf-site`. An issue is covered when an open pull request head is `issue-<number>` or the body contains `Fixes #<number>`.
4. For each open issue that has no covering pull request, the runner opens one visible Cursor chat in derf-site, unless that issue already has a running chat worker. Platform tickets 89–102, 108, and 197 are launched the same way. The person confirms the deeplink prompt once. Record the issue number in `launched`.
5. Do not launch a second agent for an issue that already has a running local or cloud agent or a covering pull request. If that agent has stopped and the issue still has no covering pull request, the runner opens a replacement local agent on the next walk. The runner removes `agent:skip` from open issues and does not add it again. Do not resume a chat subagent for that issue.
6. If a covering pull request has merge conflicts, merge current upstream `main` into its head branch, resolve the conflicts, and push. Do not merge that pull request until CI is green again.
7. The runner merges at most one covering pull request per walk, and only when every CI check on it has passed and GitHub reports it mergeable. Do not merge a pull request with failing or pending checks.
8. After a merge, the runner deploys with the existing production script. Do not change nginx. Do not restart the VPN.
9. After the deploy, read the issue named by `Fixes #<number>`. If it is still open, close it with `gh issue close`. GitHub closes it automatically when the pull request body contains `Fixes #<number>`; the close command is the fallback.
10. If a merged pull request left its issue open and the close failed, record that and retry on the next tick.
11. If a finished worker left no inbox note, write one from its report. Then fold inbox notes with the learn skill.
12. Write `state.json`.

## Launch prompt

The subagent prompt names one issue: number, title, and URL. It tells the worker to read:

- `/Users/alexey.dobrov/derf-site/.cursor/skills/derf-issue-worker/SKILL.md`
- `/Users/alexey.dobrov/derf-site/.cursor/skills/derf-issue-audit/SKILL.md`
- `/Users/alexey.dobrov/derf-site/.cursor/skills/derf-issue-learn/SKILL.md`
- `/Users/alexey.dobrov/derf-site/.cursor/skills/derf-issue-learn/lessons.md`

The worker does not merge, does not deploy, and does not close the issue. **This launchd runner** may do those steps on its tick. **Chat agents** must not tell the user to merge, deploy, or run watch — they follow `.cursor/skills/derf-project-pipeline/SKILL.md` and ship in-session.

## What this tick reports

Say how many issues are still open, which of them received a worker this tick, which pull request merged, whether the deploy ran, and which issues closed. If every open issue already has a worker or a covering pull request and nothing merged, say that the queue is unchanged.
