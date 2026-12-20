import json
import pathlib
import sys
import tempfile
import unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))
import collect  # noqa: E402


def sample(sid="cs2"):
    base = ROOT / "samples" / sid
    return {k: json.loads((base / f"{k}.json").read_text()) for k in ("portfolio", "history", "ledger", "settings")}


class CheckTests(unittest.TestCase):
    def test_every_sample_passes(self):
        for sid in ("cs2", "pokemon", "politicians", "cramer"):
            self.assertEqual(collect.check(sample(sid)), [], sid)

    def test_missing_file(self):
        f = sample()
        del f["ledger"]
        self.assertIn("missing ledger", collect.check(f))

    def test_inflated_total(self):
        f = sample()
        f["portfolio"]["total_value"] += 500
        self.assertTrue(any("total value" in p for p in collect.check(f)))

    def test_broken_hash_chain(self):
        f = sample()
        f["ledger"]["transactions"][3]["prev_hash"] = "0" * 64
        self.assertTrue(any("hash chain" in p for p in collect.check(f)))

    def test_out_of_order_history(self):
        f = sample()
        s = f["history"]["snapshots"]
        s[1], s[2] = s[2], s[1]
        self.assertTrue(any("date order" in p for p in collect.check(f)))


class CollectTests(unittest.TestCase):
    def test_bad_strategy_is_held_back(self):
        reg = collect.load_registry()
        with tempfile.TemporaryDirectory() as tmp:
            src = pathlib.Path(tmp) / "repo"
            for key, rel in reg["default_files"].items():
                body = (ROOT / "samples" / "cs2" / pathlib.PurePosixPath(rel).name)
                if body.exists():
                    (src / rel).parent.mkdir(parents=True, exist_ok=True)
                    (src / rel).write_bytes(body.read_bytes())
            p = json.loads((src / "data/portfolio.json").read_text())
            p["cash"] += 1000
            (src / "data/portfolio.json").write_text(json.dumps(p))
            out = pathlib.Path(tmp) / "out"
            res = collect.collect_one({"id": "cs2"}, reg["default_files"], out / "cs2", local=src)
            self.assertEqual(res["status"], "error")
            self.assertFalse((out / "cs2").exists(), "held-back data must not be published")

    def test_registry_ids_unique(self):
        ids = [s["id"] for s in collect.load_registry()["strategies"]]
        self.assertEqual(len(ids), len(set(ids)))
        self.assertLessEqual(len(ids), 5, "the dashboard has validated colors for five strategies")


if __name__ == "__main__":
    unittest.main()
