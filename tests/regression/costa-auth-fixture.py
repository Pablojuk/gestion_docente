"""Crea cuentas sintéticas mediante Auth en el stack local del workflow."""
import json
import os
from urllib.error import HTTPError
from urllib.request import Request, urlopen


def main():
    clave = os.environ["COSTA_QA_SERVICE_KEY"]
    cuentas = {
        "2701": "docente.costa@example.test",
        "2702": "docente.otro@example.test",
        "2710": "rectorado.costa@example.test",
        "2711": "representante.costa@example.test",
        "2712": "otro.representante@example.test",
    }
    for sufijo, correo in cuentas.items():
        usuario = "00000000-0000-4000-8000-00000000" + sufijo
        cuerpo = {
            "id": usuario, "email": correo, "password": os.environ["COSTA_QA_PASSWORD"], "email_confirm": True,
        }
        peticion = Request(
            "http://127.0.0.1:54321/auth/v1/admin/users",
            json.dumps(cuerpo).encode(),
            headers={"apikey": clave, "Authorization": f"Bearer {clave}", "Content-Type": "application/json"},
        )
        try:
            with urlopen(peticion, timeout=15) as respuesta:
                assert json.load(respuesta)["id"] == usuario
        except HTTPError as error:
            raise RuntimeError(f"Auth no creó la cuenta sintética {sufijo}: HTTP {error.code}") from None


if __name__ == "__main__":
    main()
