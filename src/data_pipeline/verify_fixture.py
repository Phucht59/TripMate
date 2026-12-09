"""B02 deterministic smoke only, not the B04 catalog pipeline."""
from pathlib import Path
import hashlib
import json
import duckdb

path = Path(__file__).resolve().parents[1] / 'data' / 'fixtures' / 'foundation.json'
payload = json.loads(path.read_text(encoding='utf-8'))
assert payload['synthetic'] is True
assert payload['schema'] == 'foundation-spike-v1'
con = duckdb.connect(':memory:')
try:
    con.execute('CREATE TABLE routes(position INTEGER, route_id VARCHAR)')
    con.executemany('INSERT INTO routes VALUES (?, ?)', list(enumerate(payload['routeIds'])))
    total, distinct_count = con.execute('SELECT count(*), count(DISTINCT route_id) FROM routes').fetchone()
    ids = [row[0] for row in con.execute('SELECT route_id FROM routes ORDER BY position').fetchall()]
    assert (total, distinct_count) == (4, 4)
    assert ids == ['today', 'explore', 'trips', 'community']
    t = payload['trip']
    assert t['revision'] == 1 and t['state'] == 'OPEN'
    canonical = json.dumps({'schema': payload['schema'], 'routes': ids, 'trip': t}, sort_keys=True, separators=(',', ':')).encode()
    print(json.dumps({'test': 'FND-P01', 'route_count': total, 'sha256': hashlib.sha256(canonical).hexdigest(), 'duckdb_version': duckdb.__version__}, sort_keys=True))
finally:
    con.close()
