"""Check that a Capacitor package serves the expected offline pilot bundle."""

import argparse
import json
import re
from pathlib import Path
from zipfile import ZipFile

APP_ID = "ec.gestiondocente.piloto"
FORBIDDEN = re.compile(
    rb"supabase\.(?:co|in)|VITE_SUPABASE|\b(?:sb_secret|sb_publishable)_"
    rb"|\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}"
    rb"|-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----",
    re.IGNORECASE,
)


def verify(assets, read, asset_prefix, config_path):
    config = json.loads(read(config_path))
    if config.get("appId") != APP_ID or config.get("webDir") != "dist-mobile":
        raise ValueError("Configuración de identidad o directorio inesperada")
    if "server" in config:
        raise ValueError("El piloto debe usar el servidor local predeterminado de Capacitor")

    paths = sorted(path for path in assets.rglob("*") if path.is_file())
    if not paths or not (assets / "index.html").is_file() or not (assets / "assets").is_dir():
        raise ValueError("Bundle móvil incompleto")

    html = (assets / "index.html").read_text()
    if './assets/' not in html or 'viewport-fit=cover' not in html:
        raise ValueError("Rutas de recursos o viewport incorrectos")
    if "connect-src 'none'" not in html:
        raise ValueError("Falta el bloqueo de conexiones del piloto")

    for path in paths:
        relative = path.relative_to(assets).as_posix()
        if any(part.startswith(".") for part in path.relative_to(assets).parts):
            raise ValueError(f"Archivo oculto en el bundle: {relative}")
        content = read(f"{asset_prefix}{relative}")
        if content != path.read_bytes():
            raise ValueError(f"El paquete contiene una versión distinta de {relative}")
        if FORBIDDEN.search(content):
            raise ValueError(f"Configuración de backend o material sensible en {relative}")

    print(f"Paquete local verificado: {len(paths)} archivos coinciden con {assets}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("bundle", type=Path)
    parser.add_argument("target", type=Path)
    args = parser.parse_args()
    if args.target.is_dir():
        verify(args.bundle, lambda name: (args.target / name).read_bytes(), "public/", "capacitor.config.json")
    else:
        with ZipFile(args.target) as apk:
            verify(args.bundle, apk.read, "assets/public/", "assets/capacitor.config.json")
