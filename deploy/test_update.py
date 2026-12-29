import io
import fcntl
import json
import os
from pathlib import Path
import tarfile
import tempfile
import unittest
from unittest.mock import patch

import update


class ReleaseTest(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.addCleanup(os.chdir, Path.cwd())
        os.chdir(tmp.name)
        self.old = "a" * 40
        self.new = "b" * 40
        for rev in (self.old, self.new):
            (update.RELEASES / rev).mkdir(parents=True)
        self.state = {"current": self.old}
        update.save(self.state)
        for name in ("backup", "compose", "activate", "refs"):
            mock = patch.object(update, name)
            setattr(self, name, mock.start())
            self.addCleanup(mock.stop)
        self.refs.return_value = self.new

    def saved(self):
        return json.loads(update.STATE.read_text())

    def test_status_works_during_deployment(self):
        update.save(dict(self.state, pending=self.new))
        with open(".deploy.lock", "a") as lock, patch.object(os, "chdir"), patch.object(
            os, "umask"
        ), patch("builtins.print") as output:
            fcntl.flock(lock, fcntl.LOCK_EX)
            update.main("status")
            self.assertEqual(json.loads(output.call_args.args[0])["pending"], self.new)

    def test_failed_health_check_restores_previous_version(self):
        self.activate.side_effect = [RuntimeError(), None]
        with self.assertRaises(RuntimeError):
            update.deploy(self.state, self.new)
        self.assertEqual([x.args[0] for x in self.activate.call_args_list],
                         [self.new, self.old])
        self.assertEqual(self.saved(), {"current": self.old, "blocked": self.new})

    def test_manual_rollback_pauses_updates(self):
        update.deploy(self.state, self.new)
        update.deploy(self.saved(), self.old, manual=True)
        self.assertEqual(self.saved(), {"current": self.old, "previous": self.new,
                                        "paused": True})

    def test_failed_backup_and_outdated_revision_do_not_activate(self):
        self.refs.return_value = self.old
        update.deploy(self.state, self.new)
        self.backup.side_effect = RuntimeError()
        with self.assertRaises(RuntimeError):
            update.deploy(self.state, self.new)
        self.activate.assert_not_called()
        self.assertEqual(self.saved(), self.state)

    def test_reject_unsafe_paths(self):
        for name in ("dist/../../.env", "/etc/passwd", "compose.yaml"):
            with tarfile.open("bad.tar.gz", "w:gz") as archive:
                archive.addfile(tarfile.TarInfo(name), io.BytesIO())
            with self.assertRaises(ValueError):
                update.unpack("bad.tar.gz", Path("."), self.new)
