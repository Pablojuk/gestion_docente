"""Adapta temporalmente oauth_integration.py para probar el Worker Fetch API (portal-core.mjs) en CI."""
from pathlib import Path

p = Path("android-native/security-lab/oauth_integration.py")
src = p.read_text(encoding="utf-8")

old_cmd = '["node", "android-native/security-lab/portal/server.mjs"]'
new_cmd = '["node", "android-native/security-lab/portal/worker-loopback-adapter.mjs"]'
assert old_cmd in src, "No se encontró server.mjs en oauth_integration.py"
src = src.replace(old_cmd, new_cmd, 1)

old_close = "            browser.close()\n    finally:\n        portal.terminate()"
extra = '''            browser.close()
        # Verificaciones adicionales del Worker Fetch API en vivo (cabeceras, CSRF y rate limit)
        for bad_qs in [
            "redirect_uri=https://evil.example/cb&state=" + "a" * 43 + "&code_challenge=" + "b" * 43,
            "redirect_uri=" + callback + "&state=short&code_challenge=" + "b" * 43,
        ]:
            try:
                urlopen(portal_url + "/start?" + bad_qs, timeout=5)
                raise AssertionError("Debía rechazar /start inválido")
            except HTTPError as err:
                assert err.code == 400
                assert err.headers.get("Cache-Control") == "no-store"
                assert err.headers.get("Referrer-Policy") == "no-referrer"
                assert err.headers.get("X-Content-Type-Options") == "nosniff"
                assert "frame-ancestors 'none'" in (err.headers.get("Content-Security-Policy") or "")
        # POST /consent con Origin de terceros debe devolver 403
        csrf_req = Request(
            portal_url + "/consent",
            data=json.dumps({"email": "x@example.test", "password": "y"}).encode(),
            headers={
                "Content-Type": "application/json",
                "Origin": "https://attacker.example",
                "Cookie": "gd_consent=" + "a" * 24 + "." + "b" * 43,
            },
            method="POST",
        )
        try:
            urlopen(csrf_req, timeout=5)
            raise AssertionError("Debía rechazar Origin de terceros")
        except HTTPError as err:
            assert err.code == 403
        # POST /consent con Sec-Fetch-Site cross-site debe devolver 403
        sfs_req = Request(
            portal_url + "/consent",
            data=json.dumps({"email": "x@example.test", "password": "y"}).encode(),
            headers={
                "Content-Type": "application/json",
                "Origin": portal_url,
                "Sec-Fetch-Site": "cross-site",
                "Cookie": "gd_consent=" + "a" * 24 + "." + "b" * 43,
            },
            method="POST",
        )
        try:
            urlopen(sfs_req, timeout=5)
            raise AssertionError("Debía rechazar Sec-Fetch-Site cross-site")
        except HTTPError as err:
            assert err.code == 403
        # POST /consent repetido desde la misma IP alcanza 429 (limitación de intentos activa)
        statuses = []
        for _ in range(18):
            rl_req = Request(
                portal_url + "/consent",
                data=json.dumps({"email": "invalid@example.test", "password": "wrong"}).encode(),
                headers={
                    "Content-Type": "application/json",
                    "Origin": portal_url,
                    "Sec-Fetch-Site": "same-origin",
                    "Cookie": "gd_consent=" + "a" * 24 + "." + "b" * 43,
                },
                method="POST",
            )
            try:
                with urlopen(rl_req, timeout=5) as resp:
                    statuses.append(resp.status)
            except HTTPError as err:
                statuses.append(err.code)
        assert 429 in statuses, f"Esperaba 429 por rate limit, recibí {statuses}"
        ok("Worker Fetch API: cabeceras, rechazo CSRF/Origin/Sec-Fetch-Site, redirect inválido y rate limit 429")
    finally:
        portal.terminate()'''
assert old_close in src, "No se encontró cierre del navegador en oauth_integration.py"
src = src.replace(old_close, extra, 1)
p.write_text(src, encoding="utf-8")
print("Patched oauth_integration.py OK")
