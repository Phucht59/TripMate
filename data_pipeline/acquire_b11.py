"""Operator-only download and in-memory projection of the STB GeoJSON."""
import hashlib
import json
from datetime import datetime, timezone
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from publish_b04 import ROOT, canonical, write_atomic
from b11_curation import PLACE_REVIEW

DATASET = 'd_0f2f47515425404e6c9d2a040dd87354'
SOURCE = f'https://data.gov.sg/datasets/{DATASET}/view'
LICENCE = 'https://data.gov.sg/open-data-licence'
POLL = f'https://api-open.data.gov.sg/v1/public/api/datasets/{DATASET}/poll-download'
FIELDS = ('OBJECTID_1', 'PAGETITLE', 'ADDRESS', 'FMEL_UPD_D')
MAX_BYTES = 256 * 1024
MAX_ROWS = 250
INPUT = ROOT / 'data/raw/b11/stb-eligible.json'


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def response(url, cap):
    request = Request(url, headers={'Accept-Encoding': 'identity', 'User-Agent': 'TripMate catalog operator'})
    with build_opener(NoRedirect()).open(request, timeout=20) as result:
        data = result.read(cap + 1)
    if len(data) > cap:
        raise ValueError('Response exceeds byte cap')
    return data


def project(raw):
    content = json.loads(raw, parse_constant=lambda _: None)
    features = content.get('features')
    if content.get('type') != 'FeatureCollection' or not isinstance(features, list) or not 1 <= len(features) <= MAX_ROWS:
        raise ValueError('Unexpected GeoJSON collection')
    rows = []
    for feature in features:
        if not isinstance(feature, dict) or feature.get('type') != 'Feature':
            rows.append({})
            continue
        properties = feature.get('properties')
        geometry = feature.get('geometry')
        identity = properties.get('OBJECTID_1') if isinstance(properties, dict) else None
        if type(identity) is not int or identity not in PLACE_REVIEW:
            rows.append({'OBJECTID_1': identity if type(identity) is int else None})
            continue
        row = {key: properties.get(key) for key in FIELDS} if isinstance(properties, dict) else {}
        row['point'] = geometry.get('coordinates') if isinstance(geometry, dict) and geometry.get('type') == 'Point' else None
        rows.append(row)
    return rows


def acquire():
    reply = json.loads(response(POLL, 16 * 1024))
    if reply.get('code') != 0:
        raise ValueError('Download unavailable')
    link = reply['data']['url']
    parsed = urlsplit(link)
    if (parsed.scheme, parsed.netloc, parsed.path) != (
        'https', 's3.ap-southeast-1.amazonaws.com', f'/blobs.data.gov.sg/{DATASET}.geojson'
    ) or parsed.fragment:
        raise ValueError('Unapproved download host/path')
    raw = response(link, MAX_BYTES)
    rows = project(raw)
    manifest = {
        'dataset': DATASET, 'source': SOURCE, 'licence': LICENCE,
        'retrievedAt': datetime.now(timezone.utc).isoformat(timespec='seconds'),
        'providerDataPeriod': '2018-06', 'providerPackageDate': '2025-12-02',
        'fileSha256': hashlib.sha256(raw).hexdigest(), 'fileBytes': len(raw),
        'rowsSha256': hashlib.sha256(canonical(rows)).hexdigest(), 'rowCount': len(rows),
        'selectedFields': [*FIELDS, 'geometry.Point.coordinates'],
    }
    # Never persist the unrestricted response or the signed download URL.
    write_atomic(INPUT, canonical({'acquisition': manifest, 'rows': rows}))
    print(json.dumps(manifest, sort_keys=True))


if __name__ == '__main__':
    try:
        acquire()
    except (OSError, ValueError, TypeError, KeyError, AttributeError) as exc:
        raise SystemExit(f'STB acquisition stopped ({type(exc).__name__}).') from None
