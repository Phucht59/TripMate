from copy import deepcopy
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

from acquire_b11 import DATASET, FIELDS, LICENCE, SOURCE, project
from b11_curation import GUIDE, PLACE_REVIEW, WEB_V1_GUIDES
from publish_b04 import canonical, sha
from publish_b11 import publish, validate


def fixture():
    return signed([
        {'OBJECTID_1': identity, 'PAGETITLE': name, 'ADDRESS': 'Fixture civic address',
         'FMEL_UPD_D': '20180619175243', 'point': [103.8, 1.3]}
        for identity, (name, _) in PLACE_REVIEW.items()
    ] + [{'OBJECTID_1': 997}, {'OBJECTID_1': 909}])


def signed(rows):
    return {'acquisition': {'dataset': DATASET, 'source': SOURCE, 'licence': LICENCE,
                            'fileSha256': 'b' * 64, 'fileBytes': 7000,
                            'providerDataPeriod': '2018-06', 'providerPackageDate': '2025-12-02',
                            'retrievedAt': '2026-12-01T00:00:00+00:00',
                            'rowCount': len(rows), 'rowsSha256': sha(canonical(rows)),
                            'selectedFields': [*FIELDS, 'geometry.Point.coordinates']}, 'rows': rows}


class CatalogTests(unittest.TestCase):
    def test_projection_drops_unknown_fields_and_unaudited_rows(self):
        def feature(identity):
            return {'type': 'Feature', 'properties': {'OBJECTID_1': identity, 'PAGETITLE': 'Reviewed name',
                    'ADDRESS': 'Fixture civic address', 'IMAGE_PATH': 'prohibited', 'OVERVIEW': 'prohibited'}}
        rows = project(canonical({'type': 'FeatureCollection', 'features': [feature(1001), feature(900)]}))
        self.assertNotIn('prohibited', str(rows))
        self.assertEqual(rows[1], {'OBJECTID_1': 900})

    def test_deterministic_bytes_and_dispositions(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder)
            a = publish(fixture(), path / 'first')
            b = publish(fixture(), path / 'second')
            self.assertEqual((path / 'first/current.json').read_bytes(), (path / 'second/current.json').read_bytes())
            self.assertEqual(a['digest'], b['digest'])
            self.assertEqual(a['raw'], a['accepted'] + a['quarantined'] + a['deduplicated'])
            self.assertEqual(a['outputDocuments']['guides'], 1)

    def test_duplicate_conflict_invalid_coordinates_and_unknown_rights(self):
        rows = fixture()['rows']
        rows.extend([{**rows[0]}, {**rows[0], 'ADDRESS': 'Conflicting fixture civic address'}])
        rows[1]['point'] = [0, 0]
        rows[2]['OPENING_HOURS'] = 'withhold'
        _, dq = validate(signed(rows))
        self.assertFalse(dq['publishable'])
        self.assertEqual(dq['findings']['duplicate-identity'], [1, len(rows) - 1, len(rows)])
        self.assertEqual(dq['findings']['conflicting-source-facts'], dq['findings']['duplicate-identity'])
        self.assertEqual(dq['findings']['invalid-coordinates'], [2])
        self.assertIn('unknown-field-rights', dq['dispositions'])

    def test_missing_values_preserved_and_dangling_reference_blocks(self):
        rows = fixture()['rows']
        rows[0].update(ADDRESS=None, point=None)
        release, dq = validate(signed(rows))
        self.assertTrue(dq['publishable'])
        self.assertEqual(dq['missingness']['address'], 1)
        self.assertNotIn('coordinates', next(row for row in release['places'] if row['id'] == 'stb-1001'))
        broken = deepcopy(GUIDE)
        broken['days'][0]['stops'][0] = 'stb-99999'
        self.assertEqual(validate(signed(rows), guide=broken)[1]['generatedFindings'], ['dangling-guide-place'])

    def test_withdrawal_suppresses_exact_guide_and_keeps_social_attachment(self):
        release, dq = validate(fixture(), withdrawn=[1001], withheld_addresses=[1002])
        self.assertTrue(dq['publishable'])
        self.assertEqual(release['guides'], [])
        self.assertEqual(release['posts'][0]['attachment']['version'], 'v1')
        self.assertNotIn('address', next(row for row in release['places'] if row['id'] == 'stb-1002'))

    def test_invalid_and_interrupted_publish_preserve_previous_release(self):
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder)
            publish(fixture(), output)
            previous = (output / 'current.json').read_bytes()
            rows = fixture()['rows']
            rows[0]['point'] = [1000, 1000]
            self.assertFalse(publish(signed(rows), output)['publishable'])
            self.assertEqual((output / 'current.json').read_bytes(), previous)
            with patch.object(Path, 'replace', side_effect=OSError('interrupted publication')):
                with self.assertRaises(OSError):
                    publish(fixture(), output, withdrawn=[1001])
            self.assertEqual((output / 'current.json').read_bytes(), previous)

    def test_web_v1_guides_keep_baseline_and_resolve_only_eligible_places(self):
        base, base_dq = validate(fixture(), editorial_guides=WEB_V1_GUIDES)
        self.assertTrue(base_dq['publishable'])
        self.assertEqual(len(base['guides']), 8)
        self.assertEqual(base['guides'][0], GUIDE)
        restricted, restricted_dq = validate(fixture(), withdrawn=[1001], editorial_guides=WEB_V1_GUIDES)
        self.assertTrue(restricted_dq['publishable'])
        self.assertEqual(len(restricted['guides']), 6)
        for guide in restricted['guides']:
            self.assertNotIn('stb-1001', [stop for day in guide['days'] for stop in day['stops']])
        _, duplicate = validate(fixture(), editorial_guides=[GUIDE])
        self.assertFalse(duplicate['publishable'])
        self.assertIn('duplicate-guide-identity', duplicate['generatedFindings'])

    def test_unknown_license_or_reassigned_source_identity_fails(self):
        doc = fixture()
        doc['acquisition']['licence'] = 'unknown'
        with self.assertRaises(ValueError):
            validate(doc)
        rows = fixture()['rows']
        rows[0]['PAGETITLE'] = 'Different venue'
        self.assertIn('invalid-source-name', validate(signed(rows))[1]['dispositions'])
