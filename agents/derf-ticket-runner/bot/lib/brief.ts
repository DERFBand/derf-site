import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { TrackedIssue } from "./queue.js";

const skillPath = join(
  dirname(fileURLToPath(import.meta.url)),
  "../skills/issue-worker.md",
);

/** Prompt for the one cloud agent that implements `issue`. */
export function issueBrief(issue: TrackedIssue): string {
  const skill = readFileSync(skillPath, "utf8");
  return `${skill}

## This issue

- Number: ${issue.number}
- Title: ${issue.title}
- URL: ${issue.url}
- Repository: https://github.com/DERFBand/derf-site
- Base branch: main
- Branch to push: issue-${issue.number}
`;
}
