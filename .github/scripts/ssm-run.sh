#!/usr/bin/env bash
# Runs deploy/remote-deploy.sh on the EC2 host through AWS SSM Run Command and
# waits for it to finish. Exits non-zero if the remote command fails.
#
#   ssm-run.sh <remote-deploy.sh arguments...>
#
# Env: EC2_INSTANCE_ID, SCRIPT_REF (commit whose deploy/ files are used),
#      GITHUB_REPOSITORY, optional SSM_OUTPUT_FILE (stdout is copied there),
#      optional SSM_TIMEOUT_SECONDS (default 900).
set -Eeuo pipefail

: "${EC2_INSTANCE_ID:?EC2_INSTANCE_ID is not set}"
: "${SCRIPT_REF:?SCRIPT_REF is not set}"
: "${GITHUB_REPOSITORY:?GITHUB_REPOSITORY is not set}"
timeout="${SSM_TIMEOUT_SECONDS:-900}"

[[ "$SCRIPT_REF" =~ ^[0-9a-f]{40}$ ]] || { echo "SCRIPT_REF must be a full commit SHA" >&2; exit 1; }
for arg in "$@"; do
  [[ "$arg" =~ ^[A-Za-z0-9._:/@-]+$ ]] || { echo "unsafe argument: $arg" >&2; exit 1; }
done

raw="https://raw.githubusercontent.com/${GITHUB_REPOSITORY}/${SCRIPT_REF}/deploy"
# AWS-RunShellScript runs this with /bin/sh (dash on Ubuntu), which has no
# pipefail; keep it POSIX. remote-deploy.sh runs under bash with its own set.
remote=$(cat <<EOF
set -eu
install -d -m 0755 /opt/spendio
curl -fsSL --retry 3 "${raw}/compose.api.yaml" -o /opt/spendio/compose.api.yaml
curl -fsSL --retry 3 "${raw}/remote-deploy.sh" -o /opt/spendio/remote-deploy.sh
bash /opt/spendio/remote-deploy.sh $*
EOF
)

params=$(jq -n --arg c "$remote" --arg t "$timeout" '{commands: [$c], executionTimeout: [$t]}')
command_id=$(aws ssm send-command \
  --instance-ids "$EC2_INSTANCE_ID" \
  --document-name AWS-RunShellScript \
  --comment "spendio ${GITHUB_WORKFLOW:-deploy} run ${GITHUB_RUN_ID:-local}" \
  --timeout-seconds 60 \
  --parameters "$params" \
  --query Command.CommandId --output text)
echo "SSM command: $command_id"

deadline=$(( $(date +%s) + timeout + 60 ))
status=Pending
while :; do
  status=$(aws ssm get-command-invocation --command-id "$command_id" --instance-id "$EC2_INSTANCE_ID" \
    --query Status --output text 2>/dev/null || echo Pending)
  case "$status" in
    Pending|InProgress|Delayed) ;;
    *) break ;;
  esac
  if (( $(date +%s) > deadline )); then
    echo "Timed out waiting for SSM command" >&2
    aws ssm cancel-command --command-id "$command_id" > /dev/null 2>&1 || true
    exit 1
  fi
  sleep 5
done

out=$(aws ssm get-command-invocation --command-id "$command_id" --instance-id "$EC2_INSTANCE_ID" \
  --query StandardOutputContent --output text)
err=$(aws ssm get-command-invocation --command-id "$command_id" --instance-id "$EC2_INSTANCE_ID" \
  --query StandardErrorContent --output text)
echo "----- remote stdout -----"; printf '%s\n' "$out"
if [[ -n "$err" && "$err" != None ]]; then echo "----- remote stderr -----"; printf '%s\n' "$err"; fi
[[ -n "${SSM_OUTPUT_FILE:-}" ]] && printf '%s\n' "$out" > "$SSM_OUTPUT_FILE"

echo "SSM status: $status"
[[ "$status" == Success ]]
