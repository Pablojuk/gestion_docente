"""Check the isolated debug flavor and scan its packaged DEX and assets."""

import argparse
from pathlib import Path
import re
from zipfile import ZipFile

from check_package import FORBIDDEN

SERVER_MARKERS = re.compile(rb"service_role|SERVICE_ROLE_KEY|SUPABASE_ACCESS_TOKEN|sb_secret_")
parser = argparse.ArgumentParser()
parser.add_argument("apk")
parser.add_argument("--storage", action="store_true")
parser.add_argument("--trust", type=Path)
parser.add_argument("--gateway")
args = parser.parse_args()
loopback = b"http://127.0.0.1:54329"
if args.gateway and (args.storage or not re.fullmatch(r"https://gd-m243-\d+\.[a-z0-9-]+\.ts\.net", args.gateway)):
    raise SystemExit("Destino HTTPS del laboratorio inválido")
debug_url = args.gateway.encode("ascii") if args.gateway else loopback
with ZipFile(args.apk) as apk:
    key = "assets/pilot-permit-signer.der"
    if args.storage and key in apk.namelist():
        raise SystemExit("Clave del emisor presente en el APK de almacenamiento")
    if args.trust and (apk.namelist().count(key) != 1 or apk.read(key) != args.trust.read_bytes()):
        raise SystemExit("La clave pública empaquetada no coincide con la del emisor aislado")
    dex = [name for name in apk.namelist() if re.fullmatch(r"classes[0-9]*\.dex", name)]
    if not dex:
        raise SystemExit("APK sin clases DEX")
    debug_code = False
    for name in dex + [name for name in apk.namelist() if name.startswith("assets/") and not name.endswith("/")]:
        content = apk.read(name)
        if FORBIDDEN.search(content) or SERVER_MARKERS.search(content):
            raise SystemExit(f"Patrón de configuración o secreto de servidor en {name}")
        if args.gateway and name in dex and loopback in content:
            raise SystemExit("El APK físico incluye un destino HTTP de respaldo")
        debug_code |= name in dex and debug_url in content
    if debug_code == args.storage:
        raise SystemExit("Aislamiento incorrecto del destino de prueba nativo")
print("Aislamiento del destino de prueba y escaneo de DEX y assets aprobados.")
