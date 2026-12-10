#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
grep -qx 'project_id = "gd-remediation-test"' supabase/config.toml
test ! -f supabase/.temp/project-ref || { echo 'Usa una copia sin vincular a Supabase.'; exit 1; }
if test -n "${1:-}"; then
  if test "$1" != '--academic-regression' || test "${GITHUB_ACTIONS:-}" != 'true' || test -z "${RUNNER_TEMP:-}"; then
    echo 'La regresión académica del stack se ejecuta en GitHub Actions.' >&2
    exit 1
  fi
fi
docker info >/dev/null
container=supabase_db_gd-remediation-test
if docker ps -a --format '{{.Names}}' | grep -Fxq "$container"; then
  echo 'Ya existe el entorno temporal. Usa una copia limpia.'
  exit 1
fi
tmp=$(mktemp -d)
stack="$tmp/stack"
mkdir -p "$stack/supabase"
cp -R supabase/{config.toml,migrations,functions} "$stack/supabase/"
# El CLI ejecuta sentencias separadas; el LOCK del historial requiere una transacción.
legacy="$stack/supabase/migrations/20261204231621_numerar_estudiantes_y_eliminar_lista.sql"
{ printf 'begin;\n'; cat "$legacy"; printf '\ncommit;\n'; } > "$tmp/transaction.sql"
mv "$tmp/transaction.sql" "$legacy"
unset SUPABASE_ACCESS_TOKEN
cli() { npx --yes supabase@3.5.0 --workdir "$stack" "$@"; }
cleanup() {
  if test -n "${edge_pid:-}"; then kill "$edge_pid" 2>/dev/null || true; fi
  cli stop --no-backup >"$tmp/stop.log" 2>&1 || true
  rm -rf "$tmp"
}
trap cleanup EXIT
evidence="$PWD/backend-recovery-evidence.txt"
: > "$evidence"
echo "Motor Docker disponible. Inicio de Supabase local." | tee -a "$evidence"
cli start -x studio,postgres-meta,logflare,vector,realtime,supavisor,imgproxy >"$tmp/start.log" 2>&1 || { tail -30 "$tmp/start.log"; exit 1; }
cli db reset --local --no-seed >"$tmp/reset.log" 2>&1 || { tail -30 "$tmp/reset.log"; exit 1; }
cli status -o json >"$tmp/status.json"
export GD_TEST_DIR="$tmp" GD_TEST_CONTAINER="$container"
if test "${1:-}" = '--academic-regression'; then
  export GD_TEST_BROWSER_ORIGIN=http://127.0.0.1:4190
  printf 'APP_ORIGIN=%s\n' "$GD_TEST_BROWSER_ORIGIN" > "$tmp/edge.env"
  cli functions serve --env-file "$tmp/edge.env" >"$tmp/edge.log" 2>&1 &
else
  cli functions serve >"$tmp/edge.log" 2>&1 &
fi
edge_pid=$!
python3 -u scripts/backend-isolated.py initial | tee -a "$evidence"
docker exec -i "$container" psql -X -v ON_ERROR_STOP=1 -U postgres -d postgres -At -f - < scripts/backend-catalog.sql >"$tmp/catalog.before"
docker exec "$container" pg_dump -U postgres -d postgres --data-only --column-inserts \
  --table=auth.users --table=auth.identities --table=private.user_roles --table=public.estudiantes >"$tmp/data.sql"
test -s "$tmp/data.sql"
cli db reset --local --no-seed >"$tmp/reset.log" 2>&1 || { tail -30 "$tmp/reset.log"; exit 1; }
cli status -o json >"$tmp/status.json"
docker exec -i "$container" psql -X -v ON_ERROR_STOP=1 -U postgres -d postgres --single-transaction -f - <"$tmp/data.sql" >"$tmp/restore.log"
python3 -u scripts/backend-isolated.py restored | tee -a "$evidence"
docker exec -i "$container" psql -X -v ON_ERROR_STOP=1 -U postgres -d postgres -At -f - < scripts/backend-catalog.sql >"$tmp/catalog.after"
cmp "$tmp/catalog.before" "$tmp/catalog.after"
echo 'Catálogo PostgreSQL idéntico tras la restauración.' | tee -a "$evidence"
{
  printf 'begin;\n'
  cat scripts/auth-fixture.sql scripts/matriculas-fixture.sql scripts/matriculas-verificar.sql
  printf '\nrollback;\n'
} | docker exec -i "$container" psql -X -v ON_ERROR_STOP=1 -U postgres -d postgres -f - >"$tmp/matriculas.log"
echo 'Matriz de permisos: Rectorado, docentes, usuario sin rol, suspendido y anónimo aprobados.' | tee -a "$evidence"
{
  printf 'begin;\n'
  cat scripts/auth-fixture.sql scripts/certificados-verificar.sql
  if test "${1:-}" = '--academic-regression'; then
    cat <<'SQL'
select 'GD_BROWSER_FIXTURE:' || jsonb_agg(instantanea order by matricula_id,corte)::text
from private.certificados_compartidos
where (matricula_id like 'mat-nivel-%' or instantanea#>>'{grupo,curso_id}' in ('CUR-000','CUR-00A','CUR-00B'));
SQL
  fi
  cat scripts/enlaces-verificar.sql
  printf '\nrollback;\n'
} | docker exec -i "$container" psql -X -v ON_ERROR_STOP=1 -U postgres -d postgres -qAt -f - >"$tmp/certificados.log"
if test "${1:-}" = '--academic-regression'; then
  sed -n 's/^GD_BROWSER_FIXTURE://p' "$tmp/certificados.log" > "$RUNNER_TEMP/gd-browser-fixture.json"
  test -s "$RUNNER_TEMP/gd-browser-fixture.json"
fi
echo 'Emisión y ciclo de vida de certificados: matriz sintética aprobada.' | tee -a "$evidence"
cli db lint --schema public,private --level warning --fail-on none --output-format json >"$tmp/lint.json"
python3 - "$tmp/lint.json" <<'PY' | tee -a "$evidence"
import collections
import json
from pathlib import Path
import sys

raw = Path(sys.argv[1]).read_text().strip()
results = json.loads(raw) if raw else []
counts = collections.Counter()

def count_diagnostics(items, function="(sin función)"):
    if isinstance(items, dict):
        function = items.get("function", function)
        level = items.get("level") or items.get("severity")
        if isinstance(level, str) and "message" in items:
            counts[level] += 1
            context = [str(items[k]) for k in ("lineno", "statement", "detail") if k in items]
            print(f"{level}: {function} · {items['message']} · {', '.join(context)}")
        for value in items.values():
            count_diagnostics(value, function)
    elif isinstance(items, list):
        for item in items:
            count_diagnostics(item, function)

count_diagnostics(results)
print(f"Diagnóstico SQL local (public/private): {dict(counts)}")
PY
if test "${1:-}" = '--academic-regression'; then
  node --test --test-reporter=tap tests/regression/postgres*.test.mjs | tee academic-postgres.tap
  python3 -u scripts/backend-isolated.py academic | tee -a "$evidence"
  node tests/regression/performance-postgres.mjs | tee academic-performance.json
fi
