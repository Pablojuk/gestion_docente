import io
import os
from pathlib import Path
import tarfile
import tempfile
import unittest
from unittest.mock import patch

import lab


class LabTest(unittest.TestCase):
    def setUp(self):
        runner = os.environ.get("RUNNER_TEMP") if os.environ.get("GITHUB_ACTIONS") == "true" else None
        self.temp = tempfile.TemporaryDirectory(dir=runner)
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.addCleanup(os.umask, os.umask(0o077))

    def test_rejects_repo_permissions_symlinks_and_remote_environment(self):
        with self.assertRaises(RuntimeError):
            lab.root_folder(lab.REPO)
        loose = self.root / "loose"
        loose.mkdir()
        loose.chmod(0o755)
        with self.assertRaises(RuntimeError):
            lab.root_folder(loose)
        link = self.root / "link"
        link.symlink_to(loose, target_is_directory=True)
        with self.assertRaises(RuntimeError):
            lab.root_folder(link)
        for name in ("SUPABASE_ACCESS_TOKEN", "DOCKER_HOST", "DOCKER_CONTEXT"):
            with self.subTest(name=name), patch.dict(os.environ, {name: "forbidden"}, clear=True):
                with self.assertRaises(RuntimeError):
                    lab.env()

    def test_init_and_reseed_keep_signer_but_not_projects(self):
        first = lab.initialize(self.root / "first")
        self.assertEqual(lab.load_campaign(first.root), first)
        second = lab.initialize(self.root / "second", signer=first.root / "keys/permit-private.pem")
        self.assertNotEqual(first.project, second.project)
        der = Path("keys/trust/pilot-permit-signer.der")
        self.assertEqual(lab.file_sha(first.root / der), lab.file_sha(second.root / der))
        config = first.schema / "config.toml"
        self.assertIn("port = 55321", config.read_text())
        self.assertIn("enable_signup = false", config.read_text())
        (first.schema / ".temp").mkdir()
        (first.schema / ".temp/cli-latest").write_text("test")
        self.assertEqual(lab.load_campaign(first.root), first)
        (first.schema / ".temp/project-ref").write_text("blocked")
        with self.assertRaises(RuntimeError):
            lab.load_campaign(first.root)
        (first.schema / ".temp/project-ref").unlink()
        config.write_text(config.read_text() + "\n# unexpected change\n")
        with self.assertRaises(RuntimeError):
            lab.load_campaign(first.root)

    def test_status_requires_exact_loopback_port(self):
        campaign = lab.Campaign(self.root, "gd-mobile-acceptance-abc012345678")
        for url in ("https://example.invalid", "http://127.0.0.1:54321",
                    "http://127.0.0.1:55321@bad.invalid", "http://127.0.0.1:55321/path", "http://0.0.0.0:55321"):
            with self.subTest(url=url):
                lab.atomic_json(self.root / "status.json", {"API_URL": url})
                with self.assertRaises(RuntimeError):
                    lab.read_status(campaign)
        lab.atomic_json(self.root / "status.json", {"API_URL": lab.API_URL})
        self.assertEqual(lab.read_status(campaign)["API_URL"], lab.API_URL)

    def test_rejects_invalid_bridge_or_external_publication(self):
        campaign = lab.Campaign(self.root, "gd-mobile-acceptance-abc012345678")
        network = {"Driver": "bridge", "EnableIPv6": False, "Options": {lab.BRIDGE_BIND: "0.0.0.0"},
                   "Containers": {"owned": {}}}
        with patch.object(lab, "docker_json", return_value=[network]):
            with self.assertRaises(RuntimeError):
                lab.ensure_network(campaign)
        network["Options"][lab.BRIDGE_BIND] = "127.0.0.1"
        container = {"Name": "/" + campaign.database, "NetworkSettings": {
            "Networks": {campaign.network: {}}, "Ports": {"55321/tcp": [{"HostIp": "0.0.0.0"}]}}}
        with patch.object(lab, "docker_json", side_effect=([network], [container])):
            with self.assertRaises(RuntimeError):
                lab.attached(campaign)
        container["NetworkSettings"]["Ports"]["55321/tcp"][0]["HostIp"] = "127.0.0.1"
        with patch.object(lab, "docker_json", side_effect=([network], [container])):
            self.assertEqual(lab.attached(campaign), [container])

    def test_restart_refuses_to_recreate_a_lost_volume(self):
        campaign = lab.Campaign(self.root, "gd-mobile-acceptance-abc012345678")
        lab.atomic_json(self.root / "retained.json", [campaign.database])
        with (patch.object(lab, "docker_guard"), patch.object(lab, "ensure_network"), patch.object(lab, "attached"),
              patch.object(lab, "pid_for", return_value=None), patch.object(lab, "tcp_ready", return_value=False),
              patch.object(lab, "docker_json", return_value=[]), patch.object(lab, "cli") as cli):
            with self.assertRaisesRegex(RuntimeError, "Falta un volumen"):
                lab.start(campaign)
            cli.assert_not_called()

    def test_archive_rejects_unsafe_path_before_extraction(self):
        archive_file = self.root / "not-safe.tar.gz"
        with tarfile.open(archive_file, "w:gz") as archive:
            entry = tarfile.TarInfo("../other-campaign")
            entry.size = 3
            archive.addfile(entry, io.BytesIO(b"bad"))
        with patch.object(lab, "docker_json", return_value=[{}]), patch.object(lab, "run") as runner:
            with self.assertRaises(RuntimeError):
                lab.archive_volume("sha256:" + "a" * 64, "volume", "read", archive_file)
            runner.assert_not_called()


if __name__ == "__main__":
    unittest.main()
