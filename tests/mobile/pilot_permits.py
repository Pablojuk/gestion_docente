"""Offline permit issuer for the isolated pilot gateway."""

import base64
from dataclasses import dataclass
import hashlib
import json
import re
import secrets
from threading import Lock
from time import monotonic, time
from uuid import uuid4

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec, padding, rsa

ISSUER = "gd-mobile-pilot-issuer"
AUDIENCE = "gd-android-offline"
ENVIRONMENT = "gd-isolated-ci"
TYPE = "gd-offline+jwt"
MAX_AGE = 72 * 60 * 60
PROOF_DOMAIN = b"gestion-docente/m23/device-possession/v1\n"
CHALLENGE_AGE = 60
MAX_CHALLENGES = 512


class Rejected(Exception):
    def __init__(self, status):
        self.status = status


def b64(data):
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def unb64(value, limit=1024):
    if not isinstance(value, str) or not 0 < len(value) <= limit or not re.fullmatch(r"[A-Za-z0-9_-]+", value):
        raise Rejected(400)
    try:
        data = base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))
    except ValueError:
        raise Rejected(400) from None
    if b64(data) != value:
        raise Rejected(400)
    return data


def fingerprint(data):
    return b64(hashlib.sha256(data).digest())


def public_bytes(key):
    return key.public_bytes(serialization.Encoding.DER, serialization.PublicFormat.SubjectPublicKeyInfo)


def session_reference(token):
    return fingerprint(token.encode("ascii"))


def binding(profile):
    return (profile["userId"], profile["institution"]["id"], profile["role"])


@dataclass(frozen=True)
class Challenge:
    key: ec.EllipticCurvePublicKey
    session: str
    identity: tuple
    expires: float


class PilotPermits:
    def __init__(self, private_path):
        self.signer = serialization.load_pem_private_key(private_path.read_bytes(), password=None)
        if not isinstance(self.signer, rsa.RSAPrivateKey) or self.signer.key_size < 2048:
            raise ValueError("Se requiere una clave RSA de al menos 2048 bits")
        self.kid = fingerprint(public_bytes(self.signer.public_key()))
        self.pending = {}
        self.lock = Lock()

    def challenge(self, token, profile, data):
        if set(data) != {"deviceKey"}:
            raise Rejected(400)
        encoded = unb64(data["deviceKey"], limit=160)
        try:
            key = serialization.load_der_public_key(encoded)
        except ValueError:
            raise Rejected(400) from None
        if not isinstance(key, ec.EllipticCurvePublicKey) or not isinstance(key.curve, ec.SECP256R1):
            raise Rejected(400)
        if public_bytes(key) != encoded:
            raise Rejected(400)

        nonce = secrets.token_urlsafe(32)
        with self.lock:
            now = monotonic()
            self.pending = {key: value for key, value in self.pending.items() if value.expires > now}
            if len(self.pending) >= MAX_CHALLENGES:
                raise Rejected(429)
            self.pending[nonce] = Challenge(key, session_reference(token), binding(profile), now + CHALLENGE_AGE)
        return {"challenge": nonce}

    def issue(self, token, profile, data, *, lifetime=MAX_AGE):
        if not 1 < lifetime <= MAX_AGE:
            raise ValueError("Vigencia del emisor de prueba fuera de alcance")
        if set(data) != {"challenge", "proof"}:
            raise Rejected(400)
        nonce = data["challenge"]
        if not isinstance(nonce, str) or not re.fullmatch(r"[A-Za-z0-9_-]{43}", nonce):
            raise Rejected(400)
        proof = unb64(data["proof"], limit=112)
        with self.lock:
            entry = self.pending.get(nonce)
            if (entry is None or entry.expires <= monotonic()
                    or entry.session != session_reference(token) or entry.identity != binding(profile)):
                raise Rejected(403)
            del self.pending[nonce]
        try:
            entry.key.verify(proof, PROOF_DOMAIN + nonce.encode("ascii"), ec.ECDSA(hashes.SHA256()))
        except (InvalidSignature, ValueError):
            raise Rejected(403) from None

        user, institution, role = binding(profile)
        issued = int(time())
        header = {"typ": TYPE, "alg": "RS256", "kid": self.kid}
        claims = {
            "v": 1, "jti": str(uuid4()), "iss": ISSUER, "aud": AUDIENCE, "env": ENVIRONMENT,
            "sub": user, "institution": institution, "role": role,
            "scope": sorted(row["id"] for row in profile["assignments"]),
            "session": entry.session, "device": fingerprint(public_bytes(entry.key)),
            "nonce": nonce, "iat": issued, "exp": issued + lifetime,
        }
        signing_input = ".".join(b64(json.dumps(part, separators=(",", ":")).encode()) for part in (header, claims))
        signature = self.signer.sign(signing_input.encode("ascii"), padding.PKCS1v15(), hashes.SHA256())
        return {"permit": signing_input + "." + b64(signature)}
