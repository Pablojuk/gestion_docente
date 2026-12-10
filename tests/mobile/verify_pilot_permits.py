"""Exercise the debug issuer over HTTP with real sessions from the isolated Supabase."""

import json
import os
from pathlib import Path
import sys
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec, padding

from pilot_auth_server import DEBUG_PORT, database_api
from pilot_permits import MAX_AGE, PROOF_DOMAIN, b64, public_bytes, unb64


def gateway(path, token=None, data=None, expect=(200,)):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = "Bearer " + token
    try:
        req = Request(f"http://127.0.0.1:{DEBUG_PORT}" + path, data=json.dumps(data or {}).encode(), headers=headers)
        with urlopen(req, timeout=15) as response:
            status, result = response.status, response.read()
    except HTTPError as error:
        status, result = error.code, b""
    if status not in expect:
        raise AssertionError(f"{path}: HTTP {status}, esperado {expect}")
    return json.loads(result) if result else None


def verify(config_path, fixture_path, public_path):
    anon = json.loads(config_path.read_text())["ANON_KEY"]
    accounts = json.loads(fixture_path.read_text())
    public = serialization.load_der_public_key(public_path.read_bytes())
    device = ec.generate_private_key(ec.SECP256R1())
    other_device = ec.generate_private_key(ec.SECP256R1())
    request_key = {"deviceKey": b64(public_bytes(device.public_key()))}
    denied = (401, 403)
    challenge_path, issue_path = "/permit/challenge", "/permit/issue"

    def login(account):
        credentials = {k: accounts[account][k] for k in ("email", "password")}
        return gateway("/login", data=credentials)["accessToken"]

    def proof(nonce, private_key=device):
        signature = private_key.sign(PROOF_DOMAIN + nonce.encode("ascii"), ec.ECDSA(hashes.SHA256()))
        return {"challenge": nonce, "proof": b64(signature)}

    gateway(challenge_path, data=request_key, expect=denied)
    gateway(issue_path, expect=denied)
    for name in ("no-role", "inactive"):
        credentials = {k: accounts[name][k] for k in ("email", "password")}
        gateway("/login", data=credentials, expect=(403,))
        token = database_api(anon, "/auth/v1/token?grant_type=password", data=credentials)["access_token"]
        gateway(challenge_path, token, request_key, expect=denied)
        gateway(issue_path, token, expect=denied)
        database_api(anon, "/auth/v1/logout?scope=local", token=token, data={})

    token = login("one")
    other_token = login("two")
    gateway(challenge_path, token, {**request_key, "scope": ["mobile-assignment-two"]}, expect=(400,))
    nonce = gateway(challenge_path, token, request_key)["challenge"]
    payload = proof(nonce)
    gateway(issue_path, other_token, payload, expect=denied)
    gateway(issue_path, token, {**payload, "exp": 2**31}, expect=(400,))
    gateway(issue_path, token, {**payload, "scope": ["mobile-assignment-two"]}, expect=(400,))
    compact = gateway(issue_path, token, payload)["permit"]
    header, claims, signature = compact.split(".")
    public.verify(unb64(signature), f"{header}.{claims}".encode("ascii"), padding.PKCS1v15(), hashes.SHA256())
    issued = json.loads(unb64(claims))
    if (issued["sub"], issued["scope"], issued["exp"] - issued["iat"]) != (
        accounts["one"]["userId"], ["mobile-assignment-one"], MAX_AGE
    ):
        raise AssertionError("El alcance o la duración emitidos no corresponden a la sesión")
    gateway(issue_path, token, payload, expect=denied)

    nonce = gateway(challenge_path, token, request_key)["challenge"]
    gateway(issue_path, token, proof(nonce, other_device), expect=denied)
    gateway(issue_path, token, proof(nonce), expect=denied)

    nonce = gateway(challenge_path, token, request_key)["challenge"]
    database_api(anon, "/auth/v1/logout?scope=local", token=token, data={})
    gateway(issue_path, token, proof(nonce), expect=denied)
    gateway(challenge_path, token, request_key, expect=denied)
    database_api(anon, "/auth/v1/logout?scope=local", token=other_token, data={})
    print("Emisión con Auth real y rechazos de sesión, prueba repetida, alcance y vencimiento aprobados.")


if __name__ == "__main__":
    if os.environ.get("GITHUB_ACTIONS") != "true":
        raise SystemExit("Estas pruebas solo se ejecutan en el runner aislado.")
    verify(*map(Path, sys.argv[1:]))
