# Deployment

Production runs in two places:

| Part | Where | How it is deployed |
| ---- | ----- | ------------------ |
| API (Express) | EC2, Docker container `spendio-api`, host network, behind nginx | Image from GHCR, started by `deploy/remote-deploy.sh` over AWS SSM |
| Database | EC2, `compose.prod.yaml` (Postgres 17, loopback only) | Not touched by CI/CD apart from migrations |
| Web (Next.js) | Vercel, project root `apps/web` | Prebuilt on main, promoted on release |

There is no staging environment: every pull request runs the full CI gate, and
production deploys need manual approval.

## Workflows

| Workflow | Trigger | What it does |
| -------- | ------- | ------------ |
| `ci.yml` | Pull request, push to main | Lint, type check, unit tests, build, API image build, migration check, in parallel. `CI passed` is the single required check. New pushes cancel older PR runs. |
| `security.yml` | Pull request, push to main, Mondays 02:17 UTC | CodeQL (JS/TS and workflows), dependency review (PRs), `npm audit` (main and weekly), gitleaks secret scan. |
| `build.yml` | Push to main | Pushes `ghcr.io/<owner>/spendio-api:sha-<commit>` and uploads a Vercel production build with `--skip-domain` (not live). |
| `deploy-production.yml` | GitHub Release published (not pre-release) | Calls `_deploy.yml` for the release tag, then tags the image with the version and attaches `deployment.json` to the release. |
| `rollback.yml` | Manual (`workflow_dispatch`, input `version`) | Calls `_deploy.yml` for any earlier release tag. |
| `_deploy.yml` | Reusable | Resolve the tag (commit on main, `CI passed` green, image and web build exist) → approval on `production` → migrate → API container → promote web → smoke test. If any step fails, the API and web go back to what was live before. |

Nothing is rebuilt for production: the release deploys the exact image and
Vercel build that `build.yml` produced for the tagged commit.

Only one production deploy runs at a time (`production-deploy` concurrency
group, never cancelled). A deploy queued behind a running one waits; if a third
is queued, GitHub replaces the waiting one.

## Releasing

1. Merge the PR into main and wait for `Build` to finish on that commit.
2. Create a release with a new tag on main, e.g. `v1.4.0`, and publish it.
3. Approve the `production` deployment in the Actions run.

To roll back: Actions → **Rollback production** → Run workflow (on `main`) →
version `v1.3.2` → approve.

### Migrations must be backward compatible

Migrations run before the new API starts, and a rollback does not undo them:
an older image finds nothing new to apply. Change the schema in two steps
(expand, then contract): add columns and tables first; drop or rename only in a
later release, once no deployed version uses them.

## One-time setup

### 1. EC2 host

The instance is arm64 (t4g, Graviton), so the API image is built natively for
`linux/arm64` on GitHub's `ubuntu-24.04-arm` runners. If the instance type ever
changes to x86, change `platforms` and `runs-on` in `ci.yml` and `build.yml`.

- Docker Engine with the compose plugin (`docker compose version`), and curl.
- The SSM agent running (`sudo snap services amazon-ssm-agent` on Ubuntu AMIs).
- An instance profile (IAM role for EC2) with the managed policy
  `AmazonSSMManagedInstanceCore`. Check that the instance shows up under
  Systems Manager → Fleet Manager.
- `/home/ubuntu/spendio/apps/api/.env` stays where it is; the container reads it.
  `WEB_ORIGIN` must list the production web origin.
- Inbound port 22 does not need to be open for deploys. Port 4000 must not be
  open to the internet (nginx proxies to it on 127.0.0.1).

The first deploy stops and disables the old `spendio-api.service` systemd unit
before starting the container. If that first container is unhealthy, the
script turns the unit back on.

### 2. AWS: GitHub OIDC and the deploy role

1. IAM → Identity providers → add OpenID Connect provider
   `https://token.actions.githubusercontent.com`, audience `sts.amazonaws.com`.
2. Create a role (e.g. `spendio-github-deploy`) with this trust policy:

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Principal": { "Federated": "arn:aws:iam::<ACCOUNT_ID>:oidc-provider/token.actions.githubusercontent.com" },
         "Action": "sts:AssumeRoleWithWebIdentity",
         "Condition": {
           "StringEquals": {
             "token.actions.githubusercontent.com:aud": "sts.amazonaws.com",
             "token.actions.githubusercontent.com:sub": "repo:Bitodette@87261798/spendio@1440738683:environment:production"
           }
         }
       }
     ]
   }
   ```

   The repository uses GitHub's immutable OIDC subject, which carries the
   owner and repository IDs (`Bitodette@87261798/spendio@1440738683`), so a
   renamed or re-created repository with the same name cannot assume the role.
   The plain `repo:Bitodette/spendio:...` form is refused with "Not authorized
   to perform sts:AssumeRoleWithWebIdentity". To see the prefix GitHub sends:
   `gh api repos/Bitodette/spendio/actions/oidc/customization/sub`.

3. Attach an inline policy that allows Run Command on this instance only:

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       {
         "Effect": "Allow",
         "Action": "ssm:SendCommand",
         "Resource": [
           "arn:aws:ec2:<REGION>:<ACCOUNT_ID>:instance/<INSTANCE_ID>",
           "arn:aws:ssm:<REGION>::document/AWS-RunShellScript"
         ]
       },
       {
         "Effect": "Allow",
         "Action": ["ssm:GetCommandInvocation", "ssm:CancelCommand"],
         "Resource": "*"
       }
     ]
   }
   ```

### 3. GHCR package visibility

After `build.yml` runs on main for the first time, open the package
`spendio-api` (GitHub profile → Packages) → Package settings → change
visibility to **Public**. The EC2 host then pulls without credentials. The
image holds only compiled code from this public repository, no secrets.

### 4. Vercel

1. Import the repository as a project with **Root Directory** `apps/web`.
2. Set `NEXT_PUBLIC_API_URL` (the public API origin) for the Production
   environment, and for Preview if you use PR previews.
3. Add the production domain to the project.
4. `apps/web/vercel.json` turns off Vercel's own automatic production deploys
   from main; PR preview deployments keep working.
5. Create an access token (Account Settings → Tokens), and note the Org ID and
   Project ID (Project Settings → General, or `.vercel/project.json` after
   `vercel link`).

### 5. GitHub settings

**Environments** (Settings → Environments):

| Environment | Protection | Secrets | Variables |
| ----------- | ---------- | ------- | --------- |
| `build` | Deployment branches: `main` only | `VERCEL_TOKEN` | – |
| `production` | Required reviewers: you; deployment branches and tags: `main` and `v*` | `VERCEL_TOKEN`, `AWS_DEPLOY_ROLE_ARN` | `AWS_REGION`, `EC2_INSTANCE_ID`, `API_URL`, `WEB_URL` |

**Repository variables** (Settings → Secrets and variables → Actions → Variables):
`VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`.

**Branch protection / ruleset for `main`**: require a pull request, require the
status checks `CI passed`, `Dependency review`, `Secret scan` and the CodeQL
checks, require branches to be up to date, and block force pushes and deletion.

**Tag ruleset for `v*`** (recommended): only you can create, update or delete
release tags.
