#!/usr/bin/env python3
"""Gestiona una campaña local de aceptación Android."""
import argparse
from dataclasses import dataclass
from datetime import datetime, timezone
import fcntl
import hashlib
import json
from pathlib import Path
import os
import re
import secrets
import shutil
import signal
import socket
import subprocess
import sys
import tarfile
import time
from urllib.parse import urlsplit
from urllib.request import Request, build_opener

import seed

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
CLI = ("npx", "--yes", "supabase@3.5.0")
API_URL = "http://127.0.0.1:55321"
GATEWAY_PORT, DEVICE_PORT = 55329, 54329
BRIDGE_BIND = "com.docker.network.bridge.host_binding_ipv4"
SERVICES_SKIP = "studio,postgres-meta,logflare,vector,realtime,supavisor,imgproxy,edge-runtime,mailpit"
PROJECT = re.compile(r"gd-mobile-acceptance-[0-9a-f]{12}")
CI_BRANCH = "refs/heads/feature/m7-m8-preproduccion-integral"
CI_BRANCHES = (CI_BRANCH, "refs/heads/feature/android-redisenio-ui-ux")
MIN_BASE = "f1c4cb9332e3d797953be17d4adb5235dacee9a6"


@dataclass(frozen=True)
class Campaign:
    root: Path
    project: str

    @property
    def network(self):
        return self.project + "-loopback"

    @property
    def database(self):
        return f"supabase_db_{self.project}"

    @property
    def schema(self):
        return self.root / "stack/supabase"


def within(path, root):
    return path == root or root in path.parents


def root_folder(path, create=False):
    supplied = path.expanduser().absolute()
    path = supplied.resolve()
    if supplied != path or within(path, REPO) or within(REPO, path) or within(path, Path("/mnt")):
        raise RuntimeError("Usa una ruta privada en el sistema de archivos Linux, fuera del repositorio.")
    if os.environ.get("GITHUB_ACTIONS") == "true" and not within(path, Path(os.environ["RUNNER_TEMP"]).resolve()):
        raise RuntimeError("La campaña de CI debe estar en RUNNER_TEMP.")
    if create:
        path.mkdir(mode=0o700)
    stat = path.stat()
    if not path.is_dir() or stat.st_mode & 0o077 or stat.st_uid != os.getuid():
        raise RuntimeError("El directorio de campaña debe ser propio y privado (0700).")
    return path


def private_file(path):
    if path.is_symlink() or not path.is_file() or path.stat().st_mode & 0o077 or path.stat().st_uid != os.getuid():
        raise RuntimeError(f"Fichero privado ausente o inseguro: {path.name}")
    return path


def read_json(path):
    return json.loads(private_file(path).read_text(encoding="utf-8"))


def atomic_json(path, value):
    temporary = path.with_name(path.name + "." + secrets.token_hex(4))
    try:
        with temporary.open("x", encoding="utf-8") as file:
            json.dump(value, file, indent=2)
            file.write("\n")
            file.flush()
            os.fsync(file.fileno())
        os.replace(temporary, path)
    finally:
        temporary.unlink(missing_ok=True)


def env():
    if os.environ.get("SUPABASE_ACCESS_TOKEN") or (REPO / "supabase/.temp/project-ref").exists():
        raise RuntimeError("El laboratorio exige un checkout sin referencia remota y sin SUPABASE_ACCESS_TOKEN.")
    if os.environ.get("DOCKER_HOST") or os.environ.get("DOCKER_CONTEXT"):
        raise RuntimeError("Usa el contexto Docker local sin sobrescribir DOCKER_HOST ni DOCKER_CONTEXT.")
    if os.environ.get("GITHUB_ACTIONS") == "true":
        if os.environ.get("GITHUB_REF") not in CI_BRANCHES or not os.environ.get("RUNNER_TEMP"):
            raise RuntimeError("Solo se autoriza CI de aceptación desde una rama permitida.")
    return {key: value for key, value in os.environ.items() if not key.startswith(("SUPABASE_", "PG"))} | {
        "SUPABASE_TELEMETRY_DISABLED": "1", "SUPABASE_NO_UPDATE_NOTIFIER": "1",
    }


def run(*args, check=True, **kwargs):
    defaults = {"capture_output": True} if not {"stdout", "stderr", "capture_output"} & kwargs.keys() else {}
    result = subprocess.run(args, env=env(), **defaults, **kwargs)
    if check and result.returncode:
        raise RuntimeError(f"Falló {args[0]} {args[1]} (código {result.returncode}).")
    return result


def cli(campaign, *args, **kwargs):
    return run(*CLI, "--workdir", str(campaign.root / "stack"), "--network-id", campaign.network, *args, **kwargs)


def file_sha(path):
    digest = hashlib.sha256()
    with path.open("rb") as handle:
        for block in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(block)
    return digest.hexdigest()


def schema_sha(folder):
    digest = hashlib.sha256()
    inputs = [folder / "config.toml"]
    for directory in ("migrations", "functions"):
        inputs.extend(path for path in (folder / directory).rglob("*") if path.is_file())
    for path in sorted(inputs):
        if path.is_symlink():
            raise RuntimeError("El esquema contiene un enlace inesperado.")
        digest.update(path.relative_to(folder).as_posix().encode() + b"\0")
        digest.update(bytes.fromhex(file_sha(path)))
    return digest.hexdigest()


def copy_schema(origin, folder):
    folder.mkdir(parents=True)
    shutil.copyfile(origin / "config.toml", folder / "config.toml")
    for name in ("migrations", "functions"):
        shutil.copytree(origin / name, folder / name)


def load_campaign(path):
    root = root_folder(path)
    meta = read_json(root / "campaign.json")
    project = meta.get("project", "")
    if not PROJECT.fullmatch(project):
        raise RuntimeError("Identificador inválido de aceptación local.")
    campaign = Campaign(root, project)
    for name in (".temp/project-ref", ".env"):
        forbidden = campaign.schema / name
        if forbidden.exists() or forbidden.is_symlink():
            raise RuntimeError("El esquema aislado contiene configuración o referencia remota.")
    config = private_file(campaign.schema / "config.toml").read_text(encoding="utf-8")
    if f'project_id = "{project}"' not in config.splitlines() or schema_sha(campaign.schema) != meta["schema_sha"]:
        raise RuntimeError("Cambió el esquema fijado de la campaña.")
    return campaign


def initialize(path, source=None, signer=None, template="gd-remediation-test"):
    if run("git", "-C", str(REPO), "merge-base", "--is-ancestor", MIN_BASE, "HEAD", check=False).returncode:
        raise RuntimeError("Usa un checkout completo con el cierre M5–M6 aprobado en el historial.")
    root = root_folder(path, create=True)
    campaign = Campaign(root, "gd-mobile-acceptance-" + secrets.token_hex(6))
    copy_schema(source or REPO / "supabase", campaign.schema)
    config = campaign.schema / "config.toml"
    text = config.read_text(encoding="utf-8")
    old_project = f'project_id = "{template}"'
    if text.splitlines().count(old_project) != 1:
        raise RuntimeError("El proyecto del esquema de origen no coincide.")
    if source is None:
        for prior, current in ((54320, 55320), (54321, 55321), (54322, 55322)):
            text = re.sub(fr"(?<![0-9]){prior}(?![0-9])", str(current), text)
        text = text.replace("enable_signup = true", "enable_signup = false")
        legacy = campaign.schema / "migrations/20261204231621_numerar_estudiantes_y_eliminar_lista.sql"
        legacy.write_text("begin;\n" + legacy.read_text(encoding="utf-8") + "\ncommit;\n", encoding="utf-8")
    config.write_text(text.replace(old_project, f'project_id = "{campaign.project}"'), encoding="utf-8")
    (root / "keys/trust").mkdir(parents=True)
    key = root / "keys/permit-private.pem"
    if signer:
        shutil.copyfile(private_file(signer), key)
    else:
        run("openssl", "genpkey", "-quiet", "-algorithm", "RSA", "-pkeyopt", "rsa_keygen_bits:2048", "-out", str(key))
    run("openssl", "pkey", "-in", str(key), "-pubout", "-outform", "DER",
        "-out", str(root / "keys/trust/pilot-permit-signer.der"))
    atomic_json(root / "campaign.json", {"project": campaign.project, "schema_sha": schema_sha(campaign.schema)})
    return campaign


def read_status(campaign):
    config = read_json(campaign.root / "status.json")
    url = urlsplit(config.get("API_URL", config.get("REST_URL", "")))
    if (url.scheme, url.netloc, url.path, url.query, url.fragment) not in {
        ("http", "127.0.0.1:55321", "", "", ""), ("http", "localhost:55321", "", "", ""),
    }:
        raise RuntimeError("La API no corresponde al puerto Supabase local de aceptación.")
    return config


def docker_guard():
    name = run("docker", "context", "show", text=True).stdout.strip()
    host = run("docker", "context", "inspect", name, "--format", "{{.Endpoints.docker.Host}}", text=True).stdout.strip()
    if not host.startswith("unix:///") or not Path(host.removeprefix("unix://")).is_socket():
        raise RuntimeError("La campaña exige un Docker Engine local por socket Unix.")
    version = run("docker", "version", "--format", "{{.Server.Version}}", text=True).stdout.strip()
    major = re.match(r"^(\d+)\.", version)
    if major is None or int(major[1]) < 28:
        raise RuntimeError("Se necesita Docker Engine 28+ para aislar los puertos publicados en loopback.")


def docker_json(*args):
    result = run("docker", *args, text=True, check=False)
    return json.loads(result.stdout) if result.returncode == 0 else []


def ensure_network(campaign):
    data = docker_json("network", "inspect", campaign.network)
    if not data:
        run("docker", "network", "create", "--driver", "bridge", "--opt",
            BRIDGE_BIND + "=127.0.0.1", campaign.network)
        data = docker_json("network", "inspect", campaign.network)
    if (len(data) != 1 or data[0]["Driver"] != "bridge" or data[0]["EnableIPv6"]
            or data[0]["Options"].get(BRIDGE_BIND) != "127.0.0.1"):
        raise RuntimeError("La red Docker carece del aislamiento loopback.")


def attached(campaign):
    networks = docker_json("network", "inspect", campaign.network)
    if not networks:
        return []
    ids = list((networks[0].get("Containers") or {}).keys())
    containers = docker_json("inspect", *ids) if ids else []
    if len(ids) != len(containers):
        raise RuntimeError("Cambió la composición de la red de aceptación.")
    for service in containers:
        if not service["Name"].endswith("_" + campaign.project):
            raise RuntimeError("Hay un contenedor ajeno en la red.")
        if set(service["NetworkSettings"]["Networks"]) != {campaign.network}:
            raise RuntimeError("Un servicio de aceptación tiene otra red conectada.")
        for mappings in (service["NetworkSettings"]["Ports"] or {}).values():
            for port in mappings or []:
                if port["HostIp"] != "127.0.0.1":
                    raise RuntimeError("Se detectó una publicación fuera de loopback.")
    return containers


def sql(campaign, statement):
    return run("docker", "exec", "-i", campaign.database, "psql",
               "-XAtq", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-d", "postgres",
               input=statement, text=True).stdout


def pid_for(campaign):
    path = campaign.root / "gateway.pid"
    if not path.exists():
        return None
    pid = int(private_file(path).read_text(encoding="ascii"))
    proc = Path(f"/proc/{pid}")
    try:
        line = (proc / "cmdline").read_bytes().split(b"\0")
        if os.fsencode(HERE / "gateway.py") in line and os.fsencode(campaign.root) in line and proc.stat().st_uid == os.getuid():
            return pid
    except FileNotFoundError:
        pass
    return None


def tcp_ready(port):
    try:
        with socket.create_connection(("127.0.0.1", port), timeout=0.4):
            return True
    except OSError:
        return False


def wait_for_gateway(campaign):
    for _ in range(50):
        if pid_for(campaign) and tcp_ready(GATEWAY_PORT):
            return
        time.sleep(0.1)
    raise RuntimeError("El gateway no abrió el puerto. Consulta gateway.log en privado.")


def load_gateway():
    sys.path.insert(0, str(REPO / "tests/mobile"))
    import pilot_auth_server as gateway

    gateway.GATEWAY = API_URL
    return gateway


def volume_name(campaign, name):
    return bool(re.fullmatch(r"supabase_[a-z0-9_]+_" + re.escape(campaign.project), name))


def volume_sources(campaign, services):
    image = next((item["Image"] for item in services if item["Name"] == "/" + campaign.database), None)
    if image is None:
        raise RuntimeError("Falta la imagen de la base de aceptación.")
    volumes = {}
    for service in services:
        for mount in service["Mounts"]:
            if mount["Type"] == "volume":
                name = mount["Name"]
                if not volume_name(campaign, name):
                    raise RuntimeError("Se encontró un volumen ajeno a la campaña.")
                volumes[name] = {"image": image}
    return volumes


def start(campaign):
    docker_guard()
    ensure_network(campaign)
    attached(campaign)
    if pid_for(campaign):
        wait_for_gateway(campaign)
        return
    if tcp_ready(GATEWAY_PORT):
        raise RuntimeError(f"El puerto local {GATEWAY_PORT} pertenece a otro proceso.")
    retained = campaign.root / "retained.json"
    if retained.exists():
        for name in read_json(retained):
            if not volume_name(campaign, name) or not docker_json("volume", "inspect", name):
                raise RuntimeError("Falta un volumen de la campaña. Restaura un respaldo.")
    with (campaign.root / "start.log").open("wb") as log:
        cli(campaign, "start", "-x", SERVICES_SKIP, stdout=log, stderr=subprocess.STDOUT)
    try:
        volumes = list(volume_sources(campaign, attached(campaign)))
        if not volumes:
            raise RuntimeError("La base de aceptación requiere volúmenes persistentes.")
    except RuntimeError:
        stop_database(campaign)
        raise
    atomic_json(retained, volumes)
    with (campaign.root / "status.json").open("wb") as output, (campaign.root / "start.log").open("ab") as log:
        cli(campaign, "status", "-o", "json", stdout=output, stderr=log)
    seed.seed(campaign, read_status(campaign), lambda statement: sql(campaign, statement), atomic_json, private_file, load_gateway())
    with (campaign.root / "gateway.log").open("ab") as log:
        proc = subprocess.Popen((sys.executable, str(HERE / "gateway.py"), str(campaign.root)),
                                env=env(), stdin=subprocess.DEVNULL, stdout=log, stderr=log, start_new_session=True)
    (campaign.root / "gateway.pid").write_text(str(proc.pid), encoding="ascii")
    wait_for_gateway(campaign)
    print(f"Aceptación activa en 127.0.0.1:{GATEWAY_PORT}.")


def stop_gateway(campaign):
    pid = pid_for(campaign)
    if pid is not None:
        os.kill(pid, signal.SIGTERM)
        for _ in range(50):
            if pid_for(campaign) is None:
                break
            time.sleep(0.1)
        if pid_for(campaign) is not None:
            raise RuntimeError("El gateway no se detuvo.")
    (campaign.root / "gateway.pid").unlink(missing_ok=True)


def stop_database(campaign):
    (campaign.root / "status.json").unlink(missing_ok=True)
    with (campaign.root / "stop.log").open("wb") as log:
        cli(campaign, "stop", stdout=log, stderr=subprocess.STDOUT)


def stop(campaign):
    stop_gateway(campaign)
    docker_guard()
    attached(campaign)
    stop_database(campaign)
    print("Aceptación detenida. Se conservan datos, cuentas y claves.")


def fingerprint(campaign):
    return sql(campaign, """
        select json_build_array(
          (select count(*) from public.estudiantes where id_estudiante like 'm6-student-%'),
          (select md5(string_agg(id::text,',' order by id)) from auth.users where email like 'mobile-qa-%@example.test'),
          (select md5(string_agg(to_jsonb(m)::text,',' order by id_matricula))
            from public.matriculas m where periodo_id='mobile-period'),
          (select md5(string_agg(to_jsonb(s)::text,',' order by id))
            from public.sesiones_asistencia s where periodo_id='mobile-period'),
          (select md5(string_agg(to_jsonb(m)::text,',' order by m.sesion_id,m.matricula_id))
            from public.marcas_asistencia m join public.sesiones_asistencia s on s.id=m.sesion_id where s.periodo_id='mobile-period'),
          (select md5(string_agg(to_jsonb(c)::text,',' order by curso_id,trimestre_id,paralelo_id,asignatura_id))
            from public.cuadernos_por_insumos c where periodo_id='mobile-period'),
          (select md5(string_agg(to_jsonb(c)::text,',' order by c.cuaderno_id,c.trimestre_id,c.matricula_id))
            from public.calificaciones_cualitativas c join public.cuadernos_cualitativos l on l.id_cuaderno=c.cuaderno_id
            where l.periodo_id='mobile-period')
        );
    """).strip()


def archive_volume(image, volume, operation, filename):
    if not re.fullmatch(r"sha256:[a-f0-9]{64}", image) or not docker_json("image", "inspect", image):
        raise RuntimeError("Conserva la imagen original del motor para restaurar el respaldo.")
    if not docker_json("volume", "inspect", volume):
        raise RuntimeError("Falta el volumen de la campaña.")
    common = ("docker", "run", "--rm", "--network", "none", "--user", "0:0")
    if operation == "write":
        with filename.open("xb") as output:
            run(*common, "-v", f"{volume}:/snapshot:ro", "--entrypoint", "tar",
                image, "-czf", "-", "-C", "/snapshot", ".", stdout=output, stderr=subprocess.PIPE)
        return
    with tarfile.open(filename, "r:gz") as archive:
        for item in archive:
            path = Path(item.name)
            if path.is_absolute() or ".." in path.parts or not (item.isfile() or item.isdir()):
                raise RuntimeError("El respaldo contiene un tipo de archivo o ruta inesperados.")
    with filename.open("rb") as incoming:
        run(*common, "-i", "-v", f"{volume}:/snapshot:rw", "--entrypoint", "tar",
            image, "-xzf", "-", "-C", "/snapshot", stdin=incoming)


def backup(campaign, restart=True):
    docker_guard()
    if not pid_for(campaign):
        raise RuntimeError("Inicia la campaña antes de solicitar el respaldo.")
    volumes = volume_sources(campaign, attached(campaign))
    if not volumes:
        raise RuntimeError("El respaldo requiere volúmenes persistentes.")
    metadata = {"format": 1, "project": campaign.project, "volumes": volumes,
                "schema_sha": schema_sha(campaign.schema)}
    folder = campaign.root / "backups" / (datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ-") + secrets.token_hex(3))
    folder.mkdir(parents=True)
    try:
        stop_gateway(campaign)
        metadata["academic_fingerprint"] = fingerprint(campaign)
        stop(campaign)
        for name, item in volumes.items():
            archive = folder / (name + ".tar.gz")
            archive_volume(item["image"], name, "write", archive)
            item["sha256"] = file_sha(archive)
        copy_schema(campaign.schema, folder / "schema")
        for path in (campaign.root / "keys/permit-private.pem", campaign.root / "accounts.json"):
            target = folder / path.name
            shutil.copyfile(private_file(path), target)
            metadata[path.name] = file_sha(target)
        atomic_json(folder / "backup.json", metadata)
    finally:
        if restart:
            start(campaign)
    print(f"Respaldo privado: {folder}")
    return folder


def restore(folder, destination):
    docker_guard()
    folder = root_folder(folder)
    metadata = read_json(folder / "backup.json")
    source = Campaign(folder, metadata["project"])
    if not PROJECT.fullmatch(source.project) or metadata["format"] != 1:
        raise RuntimeError("No es un formato soportado de respaldo.")
    if schema_sha(folder / "schema") != metadata["schema_sha"] or not metadata["volumes"]:
        raise RuntimeError("El esquema o los volúmenes del respaldo están incompletos.")
    for name, item in metadata["volumes"].items():
        if not volume_name(source, name) or file_sha(private_file(folder / (name + ".tar.gz"))) != item["sha256"]:
            raise RuntimeError("Falló la integridad de volúmenes.")
    for name in ("permit-private.pem", "accounts.json"):
        if file_sha(private_file(folder / name)) != metadata[name]:
            raise RuntimeError("Falló la integridad del respaldo de identidad.")
    target = initialize(destination, source=folder / "schema", signer=folder / "permit-private.pem", template=source.project)
    saved = []
    for before, item in metadata["volumes"].items():
        name = before.removesuffix(source.project) + target.project
        if docker_json("volume", "inspect", name):
            raise RuntimeError("El volumen de destino ya existe.")
        run("docker", "volume", "create", "--label", f"com.supabase.cli.project={target.project}", name)
        archive_volume(item["image"], name, "read", folder / (before + ".tar.gz"))
        saved.append(name)
    atomic_json(target.root / "retained.json", saved)
    shutil.copyfile(folder / "accounts.json", target.root / "accounts.json")
    print(f"Respaldo restaurado en una campaña separada: {target.root}")
    return target


def verify_restore(campaign, destination):
    target = None
    try:
        saved = backup(campaign, restart=False)
        target = restore(saved, destination)
        start(target)
        if fingerprint(target) != read_json(saved / "backup.json")["academic_fingerprint"]:
            raise RuntimeError("Cambió la huella de identidades o datos académicos.")
        gateway = load_gateway()
        accounts = read_json(target.root / "accounts.json")
        key = read_status(target)["ANON_KEY"]
        for name in ("one", "two"):
            token = seed.login(gateway, key, accounts[name])
            gateway.database_api(key, "/auth/v1/logout?scope=local", token=token, data={})
        signer = Path("keys/trust/pilot-permit-signer.der")
        if file_sha(campaign.root / signer) != file_sha(target.root / signer):
            raise RuntimeError("El firmante no se conservó.")
        print("Restauración verificada: identidades, inicio de sesión, matrículas, asistencia, notas y firmante.")
    finally:
        if target is not None:
            stop(target)
        start(campaign)


def reset_access(campaign, name):
    gateway = load_gateway()
    config = read_status(campaign)
    accounts = read_json(campaign.root / "accounts.json")
    account = accounts[name]
    user_id = account["userId"]
    if not seed.UUID.fullmatch(user_id) or account["email"] != f"mobile-qa-{name}@example.test":
        raise RuntimeError("La cuenta no tiene una identidad sintética válida.")
    pending = campaign.root / "access-retry.json"
    if not pending.exists():
        atomic_json(pending, {"user": name, "password": secrets.token_urlsafe(32)})
    change = read_json(pending)
    if change["user"] != name:
        raise RuntimeError("Termina el restablecimiento pendiente.")
    key = config["SERVICE_ROLE_KEY"]
    request = Request(
        API_URL + "/auth/v1/admin/users/" + user_id, method="PUT",
        headers={"apikey": key, "Authorization": "Bearer " + key, "Content-Type": "application/json"},
        data=json.dumps({"password": change["password"]}).encode(),
    )
    with build_opener(gateway.RejectRedirects()).open(request, timeout=5) as response:
        if json.load(response)["id"] != user_id:
            raise RuntimeError("La recuperación devolvió otra identidad.")
    account["password"] = change["password"]
    anon = config["ANON_KEY"]
    token = seed.login(gateway, anon, account)
    gateway.database_api(anon, "/auth/v1/logout?scope=global", token=token, data={})
    atomic_json(campaign.root / "accounts.json", accounts)
    pending.unlink()
    print("Acceso restablecido para el mismo UUID. Consulta accounts.json en privado.")


def usb(campaign, action, device):
    if action == "usb" and not (pid_for(campaign) and tcp_ready(GATEWAY_PORT)):
        raise RuntimeError("Inicia la campaña antes de conectar el teléfono.")
    adb = ("adb", "-s", device) if device else ("adb", "-d")
    if device and not run(*adb, "get-devpath", text=True).stdout.strip().startswith("usb:"):
        raise RuntimeError("El dispositivo no está conectado por USB.")
    mappings = run(*adb, "reverse", "--list", text=True).stdout.splitlines()
    local, remote = f"tcp:{DEVICE_PORT}", f"tcp:{GATEWAY_PORT}"
    active = [row.split()[-2:] for row in mappings]
    if any(len(row) == 2 and row[0] == local and row[1] != remote for row in active):
        raise RuntimeError("Otra campaña usa el puerto de la aplicación en el teléfono.")
    present = [local, remote] in active
    if action == "usb" and not present:
        run(*adb, "reverse", "--no-rebind", local, remote)
    elif action == "disconnect" and present:
        run(*adb, "reverse", "--remove", local)
    print("Enlace USB activo." if action == "usb" else "Enlace USB retirado.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--root", required=True, type=Path, help="ruta privada en el sistema de archivos Linux")
    parser.add_argument("--device", help="identificador ADB USB si hay varios dispositivos")
    sub = parser.add_subparsers(dest="action", required=True)
    for name in ("init", "start", "stop", "restart", "status", "backup", "usb", "disconnect"):
        sub.add_parser(name)
    sub.add_parser("restore").add_argument("backup", type=Path)
    sub.add_parser("reseed").add_argument("destination", type=Path)
    sub.add_parser("verify-restore").add_argument("destination", type=Path)
    sub.add_parser("reset-access").add_argument("account", choices=seed.NAMES)
    scenario = sub.add_parser("grade-scenario")
    scenario.add_argument("--revision", type=int)
    scenario.add_argument("--value", type=int, help="nota en centésimas")
    args = parser.parse_args()
    os.umask(0o077)
    env()
    if args.action == "init":
        print(f"Campaña creada: {initialize(args.root).project}")
        return
    if args.action == "restore":
        restore(args.backup, args.root)
        return
    campaign = load_campaign(args.root)
    with (campaign.root / ".lock").open("a") as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        if args.action == "status":
            if pid_for(campaign) and tcp_ready(GATEWAY_PORT):
                state = "activa"
            elif (campaign.root / "status.json").exists():
                state = "gateway no disponible; revisa gateway.log"
            else:
                state = "detenida"
            print(f"{campaign.project}: {state}.")
        elif args.action == "restart":
            stop(campaign)
            start(campaign)
        elif args.action == "reseed":
            other = initialize(args.destination, signer=campaign.root / "keys/permit-private.pem")
            print(f"Campaña nueva lista para sembrar: {other.root}. Se conserva la campaña anterior.")
        elif args.action == "verify-restore":
            verify_restore(campaign, args.destination)
        elif args.action == "reset-access":
            reset_access(campaign, args.account)
        elif args.action == "grade-scenario":
            if (args.revision is None) != (args.value is None):
                raise RuntimeError("Para escribir, indica juntos --revision y --value.")
            seed.grade_scenario(load_gateway(), read_status(campaign)["ANON_KEY"],
                                read_json(campaign.root / "accounts.json")["two"], args.revision, args.value)
        elif args.action in ("usb", "disconnect"):
            usb(campaign, args.action, args.device)
        else:
            {"start": start, "stop": stop, "backup": backup}[args.action](campaign)


if __name__ == "__main__":
    try:
        main()
    except (OSError, RuntimeError, ValueError, KeyError, tarfile.TarError) as error:
        message = str(error) if isinstance(error, RuntimeError) else f"El laboratorio se detuvo ({type(error).__name__})."
        print(message, file=sys.stderr)
        raise SystemExit(1) from None
