import type { ToolContext } from "@grok/agent-sdk/tools";
import {
  DONE_LABEL,
  FAILED_LABEL,
  RUNNING_LABEL,
  SKIP_LABEL,
  type TrackedIssue,
} from "./queue.js";

const OWNER = "DERFBand";
const REPO = "derf-site";

type Octokit = Awaited<ReturnType<ToolContext["host"]["github"]["getOctokit"]>>;

export type PullRequestState = {
  number: number;
  url: string;
  merged: boolean;
  open: boolean;
};

const LABEL_COLORS: Record<string, string> = {
  [RUNNING_LABEL]: "1d76db",
  [FAILED_LABEL]: "b60205",
  [SKIP_LABEL]: "cfd3d7",
  [DONE_LABEL]: "0e8a16",
};

/** Open issues only. Pull requests returned by the issues API are omitted. */
export async function listOpenIssues(octokit: Octokit): Promise<TrackedIssue[]> {
  const { data } = await octokit.rest.issues.listForRepo({
    owner: OWNER,
    repo: REPO,
    state: "open",
    per_page: 100,
  });
  return data
    .filter((issue) => issue.pull_request === undefined)
    .map((issue) => ({
      number: issue.number,
      title: issue.title,
      url: issue.html_url,
      labels: issue.labels.flatMap((label) => {
        if (typeof label === "string") {
          return [label];
        }
        return label.name === undefined ? [] : [label.name];
      }),
    }));
}

/** Create the runner labels when the repository does not have them yet. */
export async function ensureRunnerLabels(octokit: Octokit): Promise<void> {
  await Promise.all(
    Object.entries(LABEL_COLORS).map(async ([name, color]) => {
      try {
        await octokit.rest.issues.getLabel({ owner: OWNER, repo: REPO, name });
      } catch {
        await octokit.rest.issues.createLabel({
          owner: OWNER,
          repo: REPO,
          name,
          color,
          description: "Set by derf-ticket-runner.",
        });
      }
    }),
  );
}

export async function addLabel(
  octokit: Octokit,
  issueNumber: number,
  name: string,
): Promise<void> {
  await octokit.rest.issues.addLabels({
    owner: OWNER,
    repo: REPO,
    issue_number: issueNumber,
    labels: [name],
  });
}

export async function removeLabel(
  octokit: Octokit,
  issueNumber: number,
  name: string,
): Promise<void> {
  try {
    await octokit.rest.issues.removeLabel({
      owner: OWNER,
      repo: REPO,
      issue_number: issueNumber,
      name,
    });
  } catch {
    // The label is already gone. The queue can continue.
  }
}

/**
 * Post `body` once. A later walk sees `marker` in an existing comment and
 * does not post again.
 */
export async function commentOnce(
  octokit: Octokit,
  issueNumber: number,
  marker: string,
  body: string,
): Promise<void> {
  const { data } = await octokit.rest.issues.listComments({
    owner: OWNER,
    repo: REPO,
    issue_number: issueNumber,
    per_page: 100,
  });
  if (data.some((comment) => (comment.body ?? "").includes(marker))) {
    return;
  }
  await octokit.rest.issues.createComment({
    owner: OWNER,
    repo: REPO,
    issue_number: issueNumber,
    body,
  });
}

/** Cloud agent id recorded by an earlier launch comment, when the queue record was lost. */
export async function launchedAgentId(
  octokit: Octokit,
  issueNumber: number,
): Promise<string | undefined> {
  const { data } = await octokit.rest.issues.listComments({
    owner: OWNER,
    repo: REPO,
    issue_number: issueNumber,
    per_page: 100,
  });
  for (const comment of data) {
    const match = /derf-ticket-runner: launched (bc-[0-9a-f-]+)/i.exec(
      comment.body ?? "",
    );
    if (match !== null) {
      return match[1];
    }
  }
  return undefined;
}

/** A pull request whose branch or body names this issue. */
export async function findPullRequest(
  octokit: Octokit,
  issueNumber: number,
): Promise<PullRequestState | undefined> {
  const { data } = await octokit.rest.pulls.list({
    owner: OWNER,
    repo: REPO,
    state: "all",
    per_page: 50,
    sort: "updated",
    direction: "desc",
  });
  const branch = `issue-${issueNumber}`;
  const marker = `Fixes #${issueNumber}`;
  const match = data.find(
    (pull) => pull.head.ref === branch || (pull.body ?? "").includes(marker),
  );
  if (match === undefined) {
    return undefined;
  }
  return {
    number: match.number,
    url: match.html_url,
    merged: match.merged_at !== null,
    open: match.state === "open",
  };
}

export async function pullRequest(
  octokit: Octokit,
  pullNumber: number,
): Promise<PullRequestState> {
  const { data } = await octokit.rest.pulls.get({
    owner: OWNER,
    repo: REPO,
    pull_number: pullNumber,
  });
  return {
    number: data.number,
    url: data.html_url,
    merged: data.merged,
    open: data.state === "open",
  };
}
