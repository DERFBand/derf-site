# Agent Git and GitHub (DERFBand/derf-site)

Local Cursor agents use GitHub user **[derf](https://github.com/derf)** and remote **`upstream`** → `DERFBand/derf-site`.

## Ship loop

1. Branch `issue-<n>` from `upstream/main`
2. `DERF_PYTHON=python3.11 ./scripts/derf-audit/proof-product.sh --quick`
3. `git push -u upstream issue-<n>`
4. `gh pr create -R DERFBand/derf-site --base main --head DERFBand:issue-<n>`
5. `gh pr checks <n> -R DERFBand/derf-site --watch`
6. `./scripts/derf-git/ship-pr.sh <n>` (squash merge, or direct `git push upstream <branch>:main` if workflow OAuth blocks CI file edits)

## Setup (once per machine)

```bash
gh auth login -h github.com
gh auth switch -u derf
gh auth refresh -h github.com -s repo,workflow,read:org
./scripts/derf-git/setup-derf-identity.sh
```

Cloud runners that only push **distort86/derf-site** keep `distort86:issue-<n>` until derf credentials are configured locally.
