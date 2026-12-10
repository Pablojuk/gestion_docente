#!/usr/bin/env bash
set -euo pipefail
test "${GITHUB_ACTIONS:-}" = true
case "${GITHUB_REF:-}" in
  refs/heads/feature/mobile-offline-first|refs/heads/feature/mobile-m24-integration) ;;
  *) exit 1 ;;
esac
test ! -e supabase/.temp/project-ref
test -d "${RUNNER_TEMP:?}"
test "$#" -eq 1
umask 077

scratch="$1"
stack="$scratch/stack"
mkdir -p "$stack/supabase"
cp -R supabase/{config.toml,migrations,functions} "$stack/supabase/"
sed -i 's/^project_id = "gd-remediation-test"$/project_id = "gd-mobile-auth-test"/' "$stack/supabase/config.toml"
grep -qx 'project_id = "gd-mobile-auth-test"' "$stack/supabase/config.toml"
# El mismo ajuste transaccional de la reconstrucción aislada existente.
legacy="$stack/supabase/migrations/20261204231621_numerar_estudiantes_y_eliminar_lista.sql"
{ printf 'begin;\n'; cat "$legacy"; printf '\ncommit;\n'; } > "$scratch/transaction.sql"
mv "$scratch/transaction.sql" "$legacy"

unset SUPABASE_ACCESS_TOKEN
cli() { npx --yes supabase@3.5.0 --workdir "$stack" "$@"; }
cleanup() {
    rm -f "$scratch/accounts.json" "$scratch/status.json"
    cli stop --no-backup >"$scratch/stop.log" 2>&1 || true
}
trap cleanup EXIT
trap 'exit 143' TERM
if ! cli start -x studio,postgres-meta,logflare,vector,realtime,supavisor,imgproxy,edge-runtime >"$scratch/start.log" 2>&1; then
    # Keep start.log private. A failed startup can include local credentials.
    echo 'No se pudo arrancar el stack desechable de Android.' >&2
    exit 1
fi
cli status -o json >"$scratch/status.json"
"${PILOT_AUTH_PYTHON:?}" -u tests/mobile/pilot_auth_server.py provision "$scratch/status.json" "$scratch/accounts.json"
"$PILOT_AUTH_PYTHON" -u tests/mobile/pilot_auth_server.py serve "$scratch/status.json" "${PILOT_SIGNING_KEY:?}" &
gateway_pid=$!
trap 'kill "$gateway_pid" 2>/dev/null || true; exit 143' TERM
wait "$gateway_pid"
