"""Create the Flutter browse catalog from the reviewed STB release and Commons file references."""
import hashlib
import json
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / 'data/staged/web-v1/current.json'
CURATION = ROOT / 'data/catalog/tripmate-media.json'
OUTPUT = ROOT / 'app/assets/travel/catalog.json'
STB = 'https://data.gov.sg/datasets/d_0f2f47515425404e6c9d2a040dd87354/view'
LICENCES = {
    'CC0 1.0': 'https://creativecommons.org/publicdomain/zero/1.0/',
    'CC BY 2.0': 'https://creativecommons.org/licenses/by/2.0/',
    'CC BY-SA 2.0': 'https://creativecommons.org/licenses/by-sa/2.0/',
    'CC BY-SA 4.0': 'https://creativecommons.org/licenses/by-sa/4.0/',
}

def media_reference(source):
    title, author, licence, width = source
    filename = title.replace(' ', '_')
    digest = hashlib.md5(filename.encode(), usedforsecurity=False).hexdigest()
    encoded = quote(filename, safe='')
    base = f'https://thumb.wikimedia.org/wikipedia/commons/thumb/{digest[0]}/{digest[:2]}/{encoded}'
    return {
        'title': title, 'author': author, 'licence': licence,
        'licenceUrl': LICENCES[licence],
        'source': f'https://commons.wikimedia.org/wiki/File:{encoded}',
        'image': f'{base}/{width}px-{encoded}',
        'thumbnail': f'{base}/330px-{encoded}',
    }

def publish():
    raw = SOURCE.read_bytes()
    release = json.loads(raw)
    notes = json.loads(CURATION.read_text(encoding='utf8'))
    if release['synthetic'] or release['region'] != 'singapore':
        raise ValueError('Expected the reviewed Singapore STB release')
    media = {key: media_reference(value) for key, value in notes['media'].items()}
    places = []
    ordered = {place['id']: place for place in release['places']}
    for key in dict.fromkeys([*notes['places'], *ordered]):
        place = ordered[key]
        photos = notes['places'].get(key, [])
        assert all(photo in media for photo in photos)
        fields = ('id', 'name', 'category', 'address', 'coordinates', 'observedOn', 'searchAliases')
        places.append({**{field: place[field] for field in fields if field in place}, 'photos': photos})
    guides = []
    for entry in release['guides']:
        cover = notes['guideCovers'][entry['id']]
        assert cover in media
        guides.append({**{field: entry[field] for field in ('id', 'name', 'description', 'days')}, 'photo': cover})
    result = {
        'schema': 1, 'release': release['releaseId'], 'sourceSha256': hashlib.sha256(raw).hexdigest(),
        'source': STB, 'licence': 'https://data.gov.sg/open-data-licence',
        'places': places, 'guides': guides, 'media': media,
    }
    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(result, ensure_ascii=False, indent=2) + '\n'
    temporary = OUTPUT.with_suffix('.tmp')
    temporary.write_text(text, encoding='utf8', newline='\n')
    temporary.replace(OUTPUT)
    print(f'{len(places)} places, {len(guides)} guides, {len(media)} Commons media')

if __name__ == '__main__':
    publish()
