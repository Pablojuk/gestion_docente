"""Smoke test of the real lab gateway over runner loopback. Never prints credentials."""
import json
from pathlib import Path
import sys
from urllib.request import Request, urlopen


def main(fixture):
    accounts = json.loads(fixture.read_text())
    account = accounts["academic"]

    def call(path, data=None, token=None):
        headers = {"Content-Type": "application/json"}
        if token:
            headers["Authorization"] = "Bearer " + token
        req = Request("http://127.0.0.1:54329" + path, headers=headers,
                      data=json.dumps(data or {}).encode(), method="POST")
        with urlopen(req, timeout=15) as response:
            return json.load(response) if response.status != 204 else None

    login = call("/login", {key: account[key] for key in ("email", "password")})
    token = login["accessToken"]
    try:
        classes = call("/academic/agenda", {"fecha": accounts["academicDate"]}, token)["clases"]
        assert len(classes) >= 2
        first = classes[0]
        record = call("/academic/clase", {"bloque": first["bloque_id"], "periodo": first["periodo"],
                                         "fecha": first["fecha"]}, token)
        assert first["habilitada"] and record["alumnos"]
    finally:
        call("/logout", token=token)
    print("Auth real, agenda y nómina sintética comprobados en el gateway del laboratorio.")


if __name__ == "__main__":
    try:
        main(Path(sys.argv[1]))
    except Exception as error:
        raise SystemExit(f"El laboratorio no pasó la comprobación previa ({type(error).__name__}).") from None
