"""Validate a bounded Singapore slice and atomically stage an eligible release."""
import argparse
from collections import Counter
from datetime import datetime
import json
from pathlib import Path
import re
import sys
import time
import unicodedata

import duckdb

from acquire_b11 import DATASET, FIELDS, INPUT, LICENCE, MAX_BYTES, MAX_ROWS, SOURCE
from b11_curation import ALIAS_REVIEW, DESTINATION, GUIDE, PLACE_REVIEW, POST, WEB_V1_GUIDES
from publish_b04 import DEFAULT_INPUT, KINDS, ROOT, canonical, read_json, references, sha, valid_row, write_atomic

OUTPUT = ROOT / 'data/staged/b11'
STB = 'stb-tourist-attractions'
PLACE_FIELDS = ['id', 'sourceId', 'sourceRef', 'name', 'searchAliases', 'category', 'destinationId',
                'coordinates', 'address', 'observedOn', 'freshness']
COLLECTION_FIELDS = {
    'destinations': ['id', 'sourceId', 'name', 'area', 'description', 'zone'],
    'guides': ['id', 'sourceId', 'name', 'description', 'destinationId', 'version', 'days'],
    'profiles': ['id', 'sourceId', 'name', 'bio'],
    'posts': ['id', 'sourceId', 'authorId', 'title', 'body', 'publishedAt', 'version', 'attachment'],
}


def clean_text(value, limit):
    if not isinstance(value, str) or any(unicodedata.category(ch).startswith('C') for ch in value):
        return None
    clean = unicodedata.normalize('NFC', ' '.join(value.split()))
    return clean if 0 < len(clean) <= limit else None


def search_alias(value):
    return ' '.join(''.join(ch if ch.isalnum() else ' ' for ch in
                           unicodedata.normalize('NFKD', value.casefold())
                           if not unicodedata.combining(ch)).split())


def attribution(acquisition):
    return (f'Contains information from Tourist Attractions accessed on {acquisition["retrievedAt"][:10]} '
            f'from Singapore Tourism Board via data.gov.sg under the Singapore Open Data Licence v1.0. {LICENCE}')


def validate_acquisition(document):
    manifest = document['acquisition']
    rows = document['rows']
    if not isinstance(rows, list) or not 1 <= len(rows) <= MAX_ROWS or len(rows) != manifest.get('rowCount') or (
        manifest.get('dataset'), manifest.get('source'), manifest.get('licence'),
        manifest.get('selectedFields'), manifest.get('providerDataPeriod'), manifest.get('rowsSha256')
    ) != (DATASET, SOURCE, LICENCE, [*FIELDS, 'geometry.Point.coordinates'], '2018-06', sha(canonical(rows))):
        raise ValueError('Unreviewed or mismatched source')
    if (not re.fullmatch(r'[a-f0-9]{64}', manifest['fileSha256']) or
            not 0 < manifest['fileBytes'] <= MAX_BYTES or
            datetime.fromisoformat(manifest['retrievedAt']).utcoffset().total_seconds() != 0):
        raise ValueError('Acquisition provenance invalid')
    return manifest, rows


def policy(fields, *, version, notice, ref, terms, accessed, copy=None, community=False, viewer=False):
    return {'version': version, 'ref': ref, 'terms': terms, 'retrievedOn': accessed, 'attribution': notice,
            'status': 'eligible', 'audience': 'members', 'withdrawal': 'suppress', 'fields': fields,
            'operations': ['display', 'store'], 'privateTripCopy': copy,
            'communityPublish': community, 'liveViewer': viewer, 'viewerAddress': False,
            'placeTextCopy': [], 'preparedPlaceFields': []}


def validate(document, withdrawn=(), withheld_addresses=(), guide=GUIDE, *, editorial_guides=()):
    manifest, rows = validate_acquisition(document)
    withdrawn, withheld_addresses = set(withdrawn), set(withheld_addresses)
    if not (withdrawn | withheld_addresses) <= PLACE_REVIEW.keys():
        raise ValueError('Restriction must target a reviewed source identity')
    passed = []
    disposition = {}
    for index, row in enumerate(rows, 1):
        identity = row.get('OBJECTID_1')
        if type(identity) is not int or identity <= 0 or identity > 2147483647:
            disposition[index] = 'invalid-identity'
        elif identity in ALIAS_REVIEW:
            disposition[index] = 'reviewed-alias-excluded'
        elif identity not in PLACE_REVIEW:
            disposition[index] = 'outside-curated-scope'
        elif set(row) != {*FIELDS, 'point'}:
            disposition[index] = 'unknown-field-rights'
        elif identity in withdrawn:
            disposition[index] = 'source-withdrawn'
        else:
            name, category = PLACE_REVIEW[identity]
            try:
                observed = datetime.strptime(str(row['FMEL_UPD_D']), '%Y%m%d%H%M%S').date().isoformat()
                if not observed.startswith(manifest['providerDataPeriod']):
                    raise ValueError('Unknown observation period')
            except ValueError:
                disposition[index] = 'unreviewed-observation'
                continue
            provider_name = clean_text(row['PAGETITLE'], 180)
            if provider_name is None or search_alias(name) not in search_alias(provider_name.replace('&', ' and ')):
                disposition[index] = 'invalid-source-name'
                continue
            point = row['point']
            if point is not None and (not isinstance(point, list) or len(point) != 2 or
                                      any(type(value) not in (int, float) for value in point)):
                disposition[index] = 'invalid-coordinates'
                continue
            address = None if identity in withheld_addresses else clean_text(row['ADDRESS'], 220)
            coordinates = None if point is None else [point[1], point[0]]
            alias = search_alias(name)
            place = {'id': f'stb-{identity}', 'sourceId': STB, 'sourceRef': str(identity),
                     'name': name, 'searchAliases': [alias], 'category': category, 'destinationId': 'singapore',
                     'observedOn': observed, 'freshness': 'stale'}
            if address is not None:
                place['address'] = address
            if coordinates is not None:
                place['coordinates'] = coordinates
            passed.append((index, identity, alias, address, coordinates, place))

    checks = {
        'duplicate-identity': 'select row_no from places qualify count(*) over (partition by source_id)>1',
        'conflicting-source-facts': '''select row_no from places qualify count(distinct concat_ws('|',
            addr, lat::varchar, lon::varchar)) over (partition by source_id)>1''',
        'ambiguous-identity': '''select row_no from places qualify
            count(distinct source_id) over (partition by alias)>1''',
        'invalid-coordinates': '''select row_no from places where lat not between 1.14 and 1.50
            or lon not between 103.58 and 104.14''',
    }
    findings = {}
    with duckdb.connect(':memory:', config={'threads': 1, 'memory_limit': '128MB'}) as db:
        db.execute('create table places(row_no int, source_id int, alias varchar, addr varchar, lat double, lon double)')
        if passed:
            db.executemany('insert into places values (?,?,?,?,?,?)', [
                (index, identity, alias, address, *(point or [None, None]))
                for index, identity, alias, address, point, _ in passed])
        for reason, sql in checks.items():
            findings[reason] = sorted(row[0] for row in db.execute(sql).fetchall())
            for index in findings[reason]:
                disposition.setdefault(index, reason)

    accepted = sorted((p for i, _, _, _, _, p in passed if i not in disposition), key=lambda p: p['id'])
    known = {p['id'] for p in accepted}
    dq_generated = []
    guides = []
    guide_ids = set()
    allowed_absence = {f'stb-{identity}' for identity in withdrawn}
    for candidate in (guide, *editorial_guides):
        if not valid_row('guides', candidate) or candidate['destinationId'] != DESTINATION['id']:
            dq_generated.append('invalid-guide-schema')
            continue
        if candidate['id'] in guide_ids:
            dq_generated.append('duplicate-guide-identity')
            continue
        guide_ids.add(candidate['id'])
        missing = {identity for kind, identity, _ in references('guides', candidate) if kind == 'places'} - known
        if missing:
            dq_generated.append('guide-suppressed-by-withdrawal' if missing <= allowed_absence else 'dangling-guide-place')
        else:
            guides.append(candidate)
    _, baseline = read_json(DEFAULT_INPUT / 'catalog.json')
    profiles = [{**profile, 'sourceId': 'sandbox-social'} for profile in baseline['profiles']]
    post = POST
    if (len(profiles) != 3 or len({p['id'] for p in profiles}) != len(profiles) or
            any(not valid_row('profiles', row) for row in profiles) or not valid_row('posts', post) or
            post['authorId'] not in {p['id'] for p in profiles} or post['attachment']['id'] != guide.get('id')):
        dq_generated.append('invalid-social-fixture')
    # Keep the immutable exact attachment on withdrawal, with target reads failing closed.
    date = manifest['retrievedAt'][:10]
    source_policies = {
        STB: policy({'places': PLACE_FIELDS}, version='2018-06-' + manifest['fileSha256'][:12],
                    notice=attribution(manifest), ref=SOURCE, terms=LICENCE, accessed=date,
                    copy='durable-v1', community=True, viewer=True),
        'tripmate-editorial': policy({k: COLLECTION_FIELDS[k] for k in ('destinations', 'guides')},
                    version='b11-editorial-v1', notice='TripMate original editorial. ' + attribution(manifest), ref='b11_curation.py',
                    terms='TripMate original editorial for the local sandbox', accessed=date,
                    copy='durable-v1', community=True, viewer=True),
        'sandbox-social': policy({k: COLLECTION_FIELDS[k] for k in ('profiles', 'posts')},
                    version='b11-social-v1', notice='Fictional TripMate member fixtures', ref='b11_curation.py',
                    terms='TripMate original synthetic content', accessed=date),
    }
    collections = {'destinations': [DESTINATION], 'places': accepted, 'guides': guides,
                   'profiles': profiles, 'posts': [post]}
    release = dict(schema=1, synthetic=False, region='singapore', assets={}, sourcePolicies=source_policies,
                   eligibility={'withdrawn': sorted(withdrawn), 'withheldAddresses': sorted(withheld_addresses)},
                   sources={key: {field: value[field] for field in ('version', 'attribution', 'retrievedOn',
                            'placeTextCopy', 'preparedPlaceFields', 'ref', 'terms')}
                            for key, value in source_policies.items()}, **collections)
    fatal = (set(disposition.values()) - {'outside-curated-scope', 'reviewed-alias-excluded', 'source-withdrawn'} or
             set(dq_generated) - {'guide-suppressed-by-withdrawal'} or len(accepted) > KINDS['places'] or
             len(guide_ids) > KINDS['guides'] or
             (len(accepted) < 20 and not withdrawn))
    dq = {'grain': 'one GeoJSON feature by input position', 'raw': len(rows), 'accepted': len(accepted),
          'quarantined': len(disposition), 'deduplicated': 0, 'dispositions': dict(Counter(disposition.values())),
          'quarantine': [{'row': index, 'reason': reason} for index, reason in sorted(disposition.items())],
          'findings': findings, 'reviewedAliasesExcluded': ALIAS_REVIEW, 'generatedFindings': dq_generated,
          'missingness': {field: sum(field not in place for place in accepted) for field in PLACE_FIELDS},
          'outputDocuments': {k: len(v) for k, v in collections.items()},
          'rightsCoverage': {'eligiblePlaces': len(accepted), 'attributedPlaces': len(accepted), 'images': 0},
          'coordinateCrs': 'EPSG:4326 latitude, longitude', 'withheldAddressCount': len(known & {f'stb-{i}' for i in withheld_addresses}),
          'publishable': not fatal}
    if dq['raw'] != dq['accepted'] + dq['quarantined'] + dq['deduplicated']:
        raise AssertionError('Incomplete input dispositions')
    return release, dq


def publish(document, output, withdrawn=(), withheld_addresses=(), guide=GUIDE, *, editorial_guides=()):
    started = time.perf_counter()
    release, dq = validate(document, withdrawn, withheld_addresses, guide, editorial_guides=editorial_guides)
    digest = sha(canonical(release)) if dq['publishable'] else None
    dq['digest'] = digest
    if digest:
        version = 'b11-' + digest[:24]
        activated = canonical({**release, 'digest': digest, 'releaseId': version})
        write_atomic(output / 'current.json', activated)
        dq['releaseId'] = version
        dq['releaseBytes'] = len(activated)
    dq['elapsedMs'] = round((time.perf_counter() - started) * 1000, 1)
    write_atomic(output / 'dq-report.json', canonical(dq))
    return dq


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--input', default=INPUT, type=Path)
    parser.add_argument('--output', default=OUTPUT, type=Path)
    parser.add_argument('--withdraw-place', default=[], action='append', type=int)
    parser.add_argument('--withhold-address', default=[], action='append', type=int)
    parser.add_argument('--web-v1-guides', action='store_true', help='Include the reviewed additional Singapore guides')
    args = parser.parse_args()
    try:
        _, data = read_json(args.input)
        dq = publish(data, args.output, args.withdraw_place, args.withhold_address,
                     editorial_guides=WEB_V1_GUIDES if args.web_v1_guides else ())
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
        print(f'B11 validation stopped ({type(exc).__name__}).', file=sys.stderr)
        return 1
    print(json.dumps({key: value for key, value in dq.items() if key != 'quarantine'}, sort_keys=True))
    return 0 if dq['publishable'] else 1


if __name__ == '__main__':
    sys.exit(main())
