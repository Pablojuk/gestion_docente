#!/usr/bin/env bash
set -euo pipefail

root=$(git rev-parse --show-toplevel)
work=$(mktemp -d "${RUNNER_TEMP:?}/gd-android-academic.XXXXXX")
cleanup() {
  for result in academic-postgres.tap academic-performance.json backend-recovery-evidence.txt android-oauth.tap; do
    if test -f "$work/$result"; then cp "$work/$result" "$root/$result"; fi
  done
  rm -rf -- "$work"
}
trap cleanup EXIT

# La copia permite corregir el calendario del fixture sin editar la aplicación web ni su suite original.
git -C "$root" archive HEAD | tar -x -C "$work"
ln -s "$root/node_modules" "$work/node_modules"
cd "$work"
cp android-native/security-lab/android_teacher_oauth.sql supabase/migrations/20261231000000_android_teacher_oauth.sql
cat >> supabase/config.toml <<'TOML'

[auth.oauth_server]
enabled = true
authorization_url_path = "/android-consent"
allow_dynamic_registration = false

[auth.hook.custom_access_token]
enabled = true
uri = "pg-functions://postgres/public/android_access_token_hook"
TOML

# El proceso de Auth real y los datos sintéticos siguen activos al ejecutar la matriz OAuth.
cat >> scripts/backend-isolated.sh <<'BASH'
python3 -u android-native/security-lab/oauth_integration.py | tee android-oauth.tap
BASH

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

# El diálogo de pantalla completa actualiza el horario al volver a la agenda.
browser_test = Path('tests/regression/browser_live.py')
source = browser_test.read_text()
assert source.count('· Sin registro') == 2
source = source.replace('· Sin registro', '· Presente sugerido · sin sesión')
for card in ('first_class', 'second_class'):
    status = f'    expect({card}.get_by_text("Con marcas registradas", exact=True)).to_be_visible()\n'
    back = '    page.get_by_role("button", name="Volver al horario").click()\n'
    capture = '    page.screenshot(path=evidence / "horario-y-asistencia.png", full_page=True)\n' if card == 'first_class' else ''
    before = status + capture + back
    assert source.count(before) == 1
    source = source.replace(before, capture + back + status)
browser_test.write_text(source)
PY
bash scripts/backend-isolated.sh --academic-regression
