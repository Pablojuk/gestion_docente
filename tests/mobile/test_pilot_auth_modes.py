"""Targeted tests for --mode ci and --mode physical in pilot_auth_server.py."""

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

MOBILE_TESTS_DIR = Path(__file__).resolve().parent
if str(MOBILE_TESTS_DIR) not in sys.path:
    sys.path.insert(0, str(MOBILE_TESTS_DIR))

import pilot_auth_server  # noqa: E402


class PilotAuthModesTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.scratch = Path(self.tmp.name) / "scratch"
        self.scratch.mkdir(mode=0o700)
        self.stack_supabase = self.scratch / "stack" / "supabase"
        self.stack_supabase.mkdir(parents=True)
        (self.stack_supabase / "config.toml").write_text('project_id = "gd-mobile-auth-test"\n', encoding="utf-8")
        self.status_file = self.scratch / "status.json"
        self.status_file.write_text(
            json.dumps({"API_URL": "http://127.0.0.1:54321", "ANON_KEY": "anon-test"}),
            encoding="utf-8",
        )
        self.accounts_file = self.scratch / "accounts.json"
        self.key_file = self.scratch / "private.pem"
        self.key_file.write_text("placeholder-for-path-check\n", encoding="utf-8")
        self.runner_temp = Path(self.tmp.name) / "runner"
        self.runner_temp.mkdir()

    def tearDown(self):
        self.tmp.cleanup()

    def ci_env(self, **overrides):
        env = {
            "GITHUB_ACTIONS": "true",
            "GITHUB_REF": "refs/heads/feature/m3-android-diseno",
            "RUNNER_TEMP": str(self.runner_temp),
        }
        env.update(overrides)
        return env

    def physical_env(self, **overrides):
        env = {"PILOT_PHYSICAL_LAB": "1"}
        env.update(overrides)
        return env

    def test_ci_mode_valid(self):
        for ref in ("refs/heads/feature/m3-android-diseno", "refs/heads/qa/m3-cierre-integrado"):
            with patch.dict(os.environ, self.ci_env(GITHUB_REF=ref), clear=True):
                cfg = pilot_auth_server.validate_runtime("ci", "provision", self.status_file, self.accounts_file)
            self.assertEqual(cfg["ANON_KEY"], "anon-test")

    def test_physical_mode_valid(self):
        with patch.dict(os.environ, self.physical_env(), clear=True):
            cfg = pilot_auth_server.validate_runtime("physical", "serve", self.status_file, self.key_file)
        self.assertEqual(cfg["API_URL"], "http://127.0.0.1:54321")

    def test_ci_mode_rejects_non_ci_or_bad_ref(self):
        with patch.dict(os.environ, self.ci_env(GITHUB_ACTIONS="false"), clear=True):
            with self.assertRaises(SystemExit):
                pilot_auth_server.validate_runtime("ci", "provision", self.status_file, self.accounts_file)
        with patch.dict(os.environ, self.ci_env(GITHUB_REF="refs/heads/main"), clear=True):
            with self.assertRaises(SystemExit):
                pilot_auth_server.validate_runtime("ci", "provision", self.status_file, self.accounts_file)

    def test_physical_mode_rejects_github_actions_or_missing_lab_flag(self):
        with patch.dict(os.environ, self.physical_env(GITHUB_ACTIONS="true"), clear=True):
            with self.assertRaises(SystemExit):
                pilot_auth_server.validate_runtime("physical", "provision", self.status_file, self.accounts_file)
        with patch.dict(os.environ, {}, clear=True):
            with self.assertRaises(SystemExit):
                pilot_auth_server.validate_runtime("physical", "provision", self.status_file, self.accounts_file)

    def test_rejects_non_loopback_api_and_non_disposable_project(self):
        self.status_file.write_text(
            json.dumps({"API_URL": "https://prod-rejected.example.invalid", "ANON_KEY": "x"}),
            encoding="utf-8",
        )
        with patch.dict(os.environ, self.physical_env(), clear=True):
            with self.assertRaises(SystemExit):
                pilot_auth_server.validate_runtime("physical", "provision", self.status_file, self.accounts_file)

        self.status_file.write_text(
            json.dumps({"API_URL": "http://127.0.0.1:54321", "ANON_KEY": "x"}),
            encoding="utf-8",
        )
        (self.stack_supabase / "config.toml").write_text('project_id = "prod-rejected-test"\n', encoding="utf-8")
        with patch.dict(os.environ, self.physical_env(), clear=True):
            with self.assertRaises(SystemExit):
                pilot_auth_server.validate_runtime("physical", "provision", self.status_file, self.accounts_file)

    def test_rejects_supabase_access_token_and_repo_paths(self):
        with patch.dict(os.environ, self.physical_env(SUPABASE_ACCESS_TOKEN="sbp_test"), clear=True):
            with self.assertRaises(SystemExit):
                pilot_auth_server.validate_runtime("physical", "provision", self.status_file, self.accounts_file)

        inside_repo = pilot_auth_server.REPO_ROOT / "private.pem"
        with patch.dict(os.environ, self.physical_env(), clear=True):
            with self.assertRaises(SystemExit):
                pilot_auth_server.validate_runtime("physical", "provision", self.status_file, inside_repo)

    def test_rejects_unknown_mode_and_preserves_imports(self):
        self.assertEqual(pilot_auth_server.DEBUG_PORT, 54329)
        self.assertTrue(callable(pilot_auth_server.database_api))
        with patch.dict(os.environ, self.physical_env(), clear=True):
            with self.assertRaises(SystemExit):
                pilot_auth_server.validate_runtime("invalid", "provision", self.status_file, self.accounts_file)

    def test_cli_rejects_missing_mode_and_looser_posix_perms(self):
        proc = subprocess.run(
            [sys.executable, str(MOBILE_TESTS_DIR / "pilot_auth_server.py"), "provision", str(self.status_file), str(self.accounts_file)],
            capture_output=True, text=True,
        )
        self.assertNotEqual(proc.returncode, 0)
        self.assertIn("--mode", proc.stderr)
        if os.name == "posix":
            self.scratch.chmod(0o755)
            with patch.dict(os.environ, self.physical_env(), clear=True):
                with self.assertRaises(SystemExit):
                    pilot_auth_server.validate_runtime("physical", "provision", self.status_file, self.accounts_file)


if __name__ == "__main__":
    unittest.main()
