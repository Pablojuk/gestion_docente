"""Check native library packaging and ELF load segments for 16 KiB Android."""

import re
import subprocess
import sys
import tempfile
from pathlib import Path
from zipfile import ZipFile

with ZipFile(sys.argv[1]) as apk, tempfile.TemporaryDirectory() as tmp:
    libraries = [name for name in apk.namelist()
                 if re.fullmatch(r"lib/(?:arm64-v8a|x86_64)/[^/]+\.so", name)]
    for abi in ("arm64-v8a", "x86_64"):
        assert f"lib/{abi}/libsqlcipher.so" in libraries, f"Falta SQLCipher para {abi}"
    for name in libraries:
        file = Path(apk.extract(name, tmp))
        output = subprocess.check_output(["readelf", "-lW", file], text=True)
        segments = [line.split() for line in output.splitlines() if re.match(r"\s+LOAD\s", line)]
        assert segments and all(int(fields[-1], 16) >= 16384 for fields in segments), name
        print(f"ELF 16 KiB verificado: {name}")
