#!/usr/bin/env bash
set -euo pipefail
script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
test ! -e supabase/.temp/project-ref
test -z "${SUPABASE_ACCESS_TOKEN:-}"
if [[ "${1:-}" == --physical ]]; then
    test "${GITHUB_ACTIONS:-}" != true
    if ! git merge-base --is-ancestor 455d0f3c0588cec576f9b5163c1f02a146312fa4 HEAD 2>/dev/null; then
        command -v git.exe >/dev/null 2>&1 && git.exe merge-base --is-ancestor 455d0f3c0588cec576f9b5163c1f02a146312fa4 HEAD
    fi
    lab_mode="physical"
    export PILOT_PHYSICAL_LAB=1
    shift
else
    test "${GITHUB_ACTIONS:-}" = true
    case "${GITHUB_REF:-}" in
        refs/heads/feature/mobile-offline-first|refs/heads/feature/m3-android-diseno|refs/heads/qa/m3-cierre-integrado|refs/heads/feature/m4-sincronizacion-asistencia|refs/heads/feature/m4-sincronizacion-integral|refs/heads/feature/m5-m6-integracion-academica|refs/heads/fix/m56-conflictos-calificaciones-offline|refs/heads/feature/m7-m8-preproduccion-integral|refs/heads/feature/android-redisenio-ui-ux) ;;
        *) exit 1 ;;
    esac
    test -d "${RUNNER_TEMP:?}"
    lab_mode="ci"
    unset PILOT_PHYSICAL_LAB || true
fi
test "$#" -eq 1
test -d "$1"
test ! -e "$1/stack"
umask 077

scratch="$1"
stack="$scratch/stack"
mkdir -p "$stack/supabase"
cp -R supabase/{config.toml,migrations,functions} "$stack/supabase/"
sed -i 's/\r$//' "$stack/supabase/config.toml"
sed -i 's/^project_id = "gd-remediation-test"$/project_id = "gd-mobile-auth-test"/' "$stack/supabase/config.toml"
grep -qx 'project_id = "gd-mobile-auth-test"' "$stack/supabase/config.toml"
# El mismo ajuste transaccional de la reconstrucción aislada existente.
legacy="$stack/supabase/migrations/20261204231621_numerar_estudiantes_y_eliminar_lista.sql"
{ printf 'begin;\n'; cat "$legacy"; printf '\ncommit;\n'; } > "$scratch/transaction.sql"
mv "$scratch/transaction.sql" "$legacy"

unset SUPABASE_ACCESS_TOKEN
cli() { npx --yes supabase@3.5.0 --workdir "$stack" "$@"; }
gateway_pid=""
cleanup() {
    if [ -n "$gateway_pid" ]; then
        kill "$gateway_pid" 2>/dev/null || true
    fi
    rm -f "$scratch/accounts.json" "$scratch/status.json"
    cli stop --no-backup >"$scratch/stop.log" 2>&1 || true
}
trap cleanup EXIT
trap 'exit 143' TERM
if ! cli start -x studio,postgres-meta,logflare,vector,realtime,supavisor,imgproxy,edge-runtime >"$scratch/start.log" 2>&1; then
    # Keep start.log private. A failed startup can include local credentials.
    echo 'No se pudo arrancar el stack desechable de M2.3.' >&2
    exit 1
fi
cli status -o json >"$scratch/status.json"
"${PILOT_AUTH_PYTHON:?}" -u "$script_dir/pilot_auth_server.py" --mode "$lab_mode" provision "$scratch/status.json" "$scratch/accounts.json"
"$PILOT_AUTH_PYTHON" -u "$script_dir/pilot_auth_server.py" --mode "$lab_mode" serve "$scratch/status.json" "${PILOT_SIGNING_KEY:?}" &
gateway_pid=$!
wait "$gateway_pid"
