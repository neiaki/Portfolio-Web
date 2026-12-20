"""Test keamanan guard script backup dan pull sync.

Jalankan dengan: python3 tests/test_backup_sync_guards.py
Memuat modul script dari folder scripts/ tanpa menjalankan main()-nya.
"""
import importlib.util
import pathlib
import tempfile
import unittest

REPO = pathlib.Path(__file__).resolve().parent.parent


def load_module(name, filename):
    spec = importlib.util.spec_from_file_location(name, REPO / "scripts" / filename)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


sync = load_module("sync_from_supabase", "sync-from-supabase.py")
backup = load_module("backup_to_supabase", "backup-to-supabase.py")


class ContainedDestTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.root = pathlib.Path(self.tmp.name) / "files"

    def tearDown(self):
        self.tmp.cleanup()

    def test_key_normal_inside_bucket(self):
        dest = sync.contained_dest(self.root, "certificates", "unpam/skor.pdf")
        self.assertEqual(dest, (self.root / "certificates" / "unpam" / "skor.pdf").resolve())

    def test_dotdot_escape_rejected(self):
        with self.assertRaises(ValueError):
            sync.contained_dest(self.root, "certificates", "../evil.txt")

    def test_nested_escape_rejected(self):
        with self.assertRaises(ValueError):
            sync.contained_dest(self.root, "certificates", "a/../../evil.txt")

    def test_absolute_key_rejected(self):
        with self.assertRaises(ValueError):
            sync.contained_dest(self.root, "certificates", "/etc/passwd")

    def test_encoded_traversal_from_cloud_url_rejected(self):
        # cloud_file_ref me-unquote %2e%2e%2f menjadi ../ sebelum dipakai.
        url = (
            "https://example.supabase.co/storage/v1/object/public/"
            "certificates/%2e%2e%2f%2e%2e%2fevil.txt"
        )
        ref = sync.cloud_file_ref("https://example.supabase.co", url)
        self.assertIsNotNone(ref)
        bucket, key = ref
        with self.assertRaises(ValueError):
            sync.contained_dest(self.root, bucket, key)


class FakeCloud(backup.Cloud):
    def __init__(self, info):
        self._info = info
        self.created = []

    def buckets_info(self):
        return dict(self._info)

    def request(self, method, path, data=None, headers=None, timeout=120):
        self.created.append((method, path, data))
        return 201, b"{}"


class EnsureBucketTests(unittest.TestCase):
    def test_existing_public_bucket_rejected(self):
        cloud = FakeCloud({"db-backups": True})
        with self.assertRaises(RuntimeError):
            cloud.ensure_bucket()
        self.assertEqual(cloud.created, [])

    def test_existing_private_bucket_accepted_without_create(self):
        cloud = FakeCloud({"db-backups": False})
        self.assertEqual(cloud.ensure_bucket(), "exists")
        self.assertEqual(cloud.created, [])

    def test_missing_bucket_created_private(self):
        cloud = FakeCloud({})
        self.assertEqual(cloud.ensure_bucket(), "created")
        self.assertEqual(len(cloud.created), 1)
        self.assertEqual(cloud.created[0][2].get("public"), False)

    def test_unverified_visibility_rejected(self):
        cloud = FakeCloud({"db-backups": None})
        with self.assertRaises(RuntimeError):
            cloud.ensure_bucket()


if __name__ == "__main__":
    unittest.main(verbosity=2)
