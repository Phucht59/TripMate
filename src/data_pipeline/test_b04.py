
import hashlib
import json
from pathlib import Path
import shutil
import tempfile
import unittest

from publish_b04 import DEFAULT_INPUT, publish


class PublicationTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        directory = Path(self.tmp.name)
        self.source = directory / "source"
        self.out = directory / "published"
        shutil.copytree(DEFAULT_INPUT, self.source)
        self.input = self.source / "catalog.json"
        self.manifest = self.source / "source-manifest.json"
        self.data = json.loads(self.input.read_bytes())
        self.policy = json.loads(self.manifest.read_bytes())

    def change(self):
        self.input.write_text(json.dumps(self.data), encoding="utf-8")
        self.policy["checksum"] = hashlib.sha256(self.input.read_bytes()).hexdigest()
        self.manifest.write_text(json.dumps(self.policy), encoding="utf-8")

    def test_clean_rerun_has_identical_bytes_and_reconciled_grain(self):
        first = publish(self.source, self.out)
        content = (self.out / "current.json").read_bytes()
        second = publish(self.source, self.out)
        self.assertEqual(first, second)
        self.assertEqual(content, (self.out / "current.json").read_bytes())
        self.assertEqual(first["raw"], 34)
        self.assertEqual(first["accepted"], 34)

    def test_quarantine_reasons_and_previous_release_survives(self):
        publish(self.source, self.out)
        current = self.out / "current.json"
        previous = current.read_bytes()
        self.data["places"][0]["coordinates"] = [91, 12]
        self.data["places"].append(self.data["places"][1].copy())
        self.data["places"][5]["sourceId"] = "unknown"
        self.data["guides"][1]["days"][0]["stops"].append("missing")
        self.change()
        result = publish(self.source, self.out)
        self.assertFalse(result["publishable"])
        self.assertEqual(result["raw"], result["accepted"] + result["quarantined"])
        self.assertEqual(result["byReason"], {
            "duplicate-identity": 2,
            "invalid-coordinates": 1,
            "orphan-reference": 1,
            "unknown-field-rights": 1,
        })
        self.assertEqual(previous, current.read_bytes())
        self.assertNotIn("unknown", {str(row.get("sourceId")) for row in result["quarantine"]})

    def test_unapproved_fields_are_rejected_and_payload_is_not_recorded(self):
        self.data["places"][0]["privateNotes"] = "Do not retain this fixture sentinel"
        self.change()
        result = publish(self.source, self.out)
        self.assertFalse(result["publishable"])
        self.assertEqual(result["byReason"], {"invalid-schema": 1, "orphan-reference": 2})
        self.assertNotIn("sentinel", (self.out / "dq-report.json").read_text(encoding="utf-8"))
        self.assertFalse((self.out / "current.json").exists())

    def test_withdrawal_preserves_unrelated_content_and_attachment_identity(self):
        original = publish(self.source, self.out)
        self.policy["sources"]["waterfront"]["status"] = "withdrawn"
        self.change()
        result = publish(self.source, self.out)
        self.assertTrue(result["publishable"])
        self.assertNotEqual(result["digest"], original["digest"])
        self.assertEqual(result["byReason"], {"dependency-withdrawn": 1, "source-withdrawn": 1})
        release = json.loads((self.out / "current.json").read_bytes())
        self.assertNotIn("waterfront", release["sources"])
        self.assertNotIn("amber-quay", {row["id"] for row in release["places"]})
        self.assertNotIn("weekend-by-the-water", {row["id"] for row in release["guides"]})
        self.assertEqual(next(p["attachment"]["id"] for p in release["posts"] if p["id"] == "slow-morning"),
                         "amber-quay")

    def test_declared_field_withdrawal_keeps_only_eligible_projection(self):
        original = publish(self.source, self.out)
        source = self.policy["sources"]["waterfront"]
        source["fields"]["places"].remove("address")
        source["withdrawnFields"] = {"places": ["address"]}
        self.change()
        result = publish(self.source, self.out)
        self.assertTrue(result["publishable"])
        self.assertEqual(result["accepted"], 34)
        self.assertEqual(result["suppressedFields"], {"places.address": 1})
        self.assertNotEqual(original["digest"], result["digest"])
        release = json.loads((self.out / "current.json").read_bytes())
        place = next(p for p in release["places"] if p["id"] == "amber-quay")
        self.assertNotIn("address", place)
        self.assertIn("facts", place)
        self.assertEqual(release["sources"]["waterfront"]["placeTextCopy"], ["name"])
        self.assertEqual(release["sources"]["waterfront"]["preparedPlaceFields"], ["name", "facts"])

    def test_unknown_or_unapproved_place_text_copy_is_denied(self):
        del self.policy["sources"]["waterfront"]["placeTextCopy"]
        self.change()
        self.assertTrue(publish(self.source, self.out)["publishable"])
        release = json.loads((self.out / "current.json").read_bytes())
        self.assertEqual(release["sources"]["waterfront"]["placeTextCopy"], [])
        self.policy["sources"]["waterfront"]["placeTextCopy"] = ["coordinates"]
        self.change()
        with self.assertRaisesRegex(ValueError, "invalid source policy"):
            publish(self.source, self.out)

    def test_prepared_rights_are_explicit_and_allowlisted(self):
        del self.policy["sources"]["waterfront"]["preparedPlaceFields"]
        self.change()
        self.assertTrue(publish(self.source, self.out)["publishable"])
        release = json.loads((self.out / "current.json").read_bytes())
        self.assertEqual(release["sources"]["waterfront"]["preparedPlaceFields"], [])
        self.policy["sources"]["waterfront"]["preparedPlaceFields"] = ["coordinates"]
        self.change()
        with self.assertRaisesRegex(ValueError, "invalid source policy"):
            publish(self.source, self.out)

    def test_ambiguous_identities_are_quarantined_without_merging(self):
        self.data["places"][2]["name"] = "Àmber Quay"
        self.change()
        result = publish(self.source, self.out)
        self.assertFalse(result["publishable"])
        self.assertEqual(result["byReason"], {"ambiguous-place-identity": 2})

    def test_tampered_input_does_not_publish(self):
        self.input.write_bytes(self.input.read_bytes() + b" ")
        with self.assertRaisesRegex(ValueError, "manifest or input mismatch"):
            publish(self.source, self.out)
        self.assertFalse((self.out / "current.json").exists())


if __name__ == "__main__":
    unittest.main()
