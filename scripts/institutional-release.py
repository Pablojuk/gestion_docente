from datetime import datetime, timezone
from hashlib import sha256
from pathlib import Path
import json
import os
import re
from urllib.error import HTTPError
from urllib.request import urlopen

output = Path("entrega")
version = os.environ["GITHUB_REF_NAME"][1:]
source = os.environ["APPROVED_SHA"]
signer = os.environ["SIGNER_SHA256"]
notes = os.environ["RELEASE_NOTES"]
directory = "https://github.com/Pablojuk/gestion_docente/releases"
package = "ec.edu.ueeh.gestiondocente"
apk = output / "Gestion-Docente.apk"
badging = (Path(os.environ["RUNNER_TEMP"]) / "android-badging").read_text()
match = re.search(r"^package: name='([^']+)' versionCode='(\d+)' versionName='([^']+)'", badging, re.M)
if not match or match[1] != package or match[3] != version:
    raise SystemExit("Paquete o versión incompatible con la etiqueta.")
code = int(match[2])
minimum = int(re.search(r"^sdkVersion:'(\d+)'", badging, re.M)[1])
try:
    with urlopen(f"{directory}/latest/download/android-update.json", timeout=20) as response:
        previous = json.loads(response.read(12000))
except HTTPError as failure:
    if failure.code != 404 or os.environ.get("GITHUB_REF_NAME") != "v1.0.0":
        raise
    previous = {"versionCode": 14, "certificateSha256": signer, "package": package}
if code <= previous["versionCode"] or previous["certificateSha256"] != signer or previous["package"] != package:
    raise SystemExit("El código de versión o el certificado incumple la continuidad institucional.")
with apk.open("rb") as stream:
    checksum = sha256()
    for block in iter(lambda: stream.read(1024 * 1024), b""):
        checksum.update(block)
digest = checksum.hexdigest()
published = datetime.now(timezone.utc).isoformat()
manifest = dict(schema=1, channel="stable", package=package, version=version, versionCode=code,
                sourceSha=source, certificateSha256=signer, minSdk=minimum, sha256=digest,
                notes=notes, publishedAt=published, security=os.environ["SECURITY_RELEASE"] == "true",
                download=f"{directory}/download/v{version}/{apk.name}")
(output / "android-update.json").write_text(json.dumps(manifest, ensure_ascii=False) + "\n")
(output / f"{apk.name}.sha256").write_text(f"{digest}  {apk.name}\n")
(output / "NOTAS.md").write_text(f"# Gestión Docente {version}\n\n{notes}\n\n"
    f"Código de versión {code}. Revisión {source}. Fecha UTC {published}.\n\n"
    "Descarga la APK y verifica la suma SHA-256. Abre el archivo desde Android y confirma "
    "la actualización sobre la instalación institucional. Conserva la aplicación y sus datos.\n")
