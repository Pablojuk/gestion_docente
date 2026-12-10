"""Check the isolated debug flavor and scan its packaged DEX and assets."""

import argparse
import re
from zipfile import ZipFile

from check_package import FORBIDDEN

SERVER_MARKERS = re.compile(rb"service_role|SERVICE_ROLE_KEY|SUPABASE_ACCESS_TOKEN|sb_secret_")
parser = argparse.ArgumentParser()
parser.add_argument("apk")
parser.add_argument("--storage", action="store_true")
args = parser.parse_args()
debug_url = b"http://127.0.0.1:54329"
with ZipFile(args.apk) as apk:
    dex = [name for name in apk.namelist() if re.fullmatch(r"classes[0-9]*\.dex", name)]
    if not dex:
        raise SystemExit("APK sin clases DEX")
    debug_code = False
    for name in dex + [name for name in apk.namelist() if name.startswith("assets/") and not name.endswith("/")]:
        content = apk.read(name)
        if FORBIDDEN.search(content) or SERVER_MARKERS.search(content):
            raise SystemExit(f"Patrón de configuración o secreto de servidor en {name}")
        debug_code |= name in dex and debug_url in content
    if debug_code == args.storage:
        raise SystemExit("Aislamiento incorrecto del destino de prueba nativo")
print("Aislamiento del destino de prueba y escaneo de DEX y assets aprobados.")
