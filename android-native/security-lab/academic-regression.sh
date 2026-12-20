#!/usr/bin/env bash
set -euo pipefail

root=$(git rev-parse --show-toplevel)
work=$(mktemp -d "${RUNNER_TEMP:?}/gd-android-academic.XXXXXX")
cleanup() {
  for result in academic-postgres.tap academic-performance.json backend-recovery-evidence.txt; do
    if test -f "$work/$result"; then cp "$work/$result" "$root/$result"; fi
  done
  rm -rf -- "$work"
}
trap cleanup EXIT

# La copia permite corregir el calendario del fixture sin editar la aplicación web ni su suite original.
git -C "$root" archive HEAD | tar -x -C "$work"
ln -s "$root/node_modules" "$work/node_modules"
cd "$work"
python3 - <<'PY'
from pathlib import Path

script = Path('scripts/backend-isolated.py')
source = script.read_text()
calendar = "select (date_trunc('week',now() at time zone 'America/Guayaquil')::date+7)::text"
assert source.count(calendar) == 1
source = source.replace(calendar, calendar.replace('+7', ''))

publish = '    journey = rpc("guardar_jornada_horario", {'
assert source.count(publish) == 2
source = source.replace(publish, '''    # Reloj de planificación temporal en la base desechable, solo durante la preparación del horario.
    setup_clock = """create or replace function private.planificacion_hoy() returns date
        language sql stable set search_path='' as $$ select %s::date $$;"""
    sql(setup_clock % ("'" + monday + "'"))
''' + publish, 1)

browser = '    subprocess.run(\n        [sys.executable, "-u", "tests/regression/browser_live.py"],'
assert source.count(browser) == 1
source = source.replace(browser, '''    sql(setup_clock % "(now() at time zone 'America/Guayaquil')")
''' + browser)

volume = '    verify_timetable_volume(rpc, admin, monday, rules)'
assert source.count(volume) == 1
source = source.replace(volume, '''    next_week = (date.fromisoformat(monday) + timedelta(days=7)).isoformat()
    verify_timetable_volume(rpc, admin, next_week, rules)''')
script.write_text(source)
PY
bash scripts/backend-isolated.sh --academic-regression
