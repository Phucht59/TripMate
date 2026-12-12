from hashlib import sha256
from html import escape
from html.parser import HTMLParser
from pathlib import Path, PurePosixPath
from struct import unpack
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile
import json


ROOT = Path.cwd()
WORK = ROOT / '.local/final-visual-restoration'
CAPTURES = WORK / 'review-captures'
DOCS = ROOT / '../report/beta2/design'
SOURCE = ROOT / 'TripMate-Beta2-Complete-Visual-Audit.zip'
OUTPUT = ROOT / 'TripMate-Beta2-Visual-Restoration-Review.zip'


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def write_json(archive, filename, value):
    archive.writestr(filename, json.dumps(value, ensure_ascii=False, indent=2) + '\n')


def png_dimensions(data):
    assert data.startswith(b'\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR')
    return unpack('>II', data[16:24])


def normalized(bounds, width, height):
    return [round(value / scale, 5) for value, scale in zip(bounds, [width, height, width, height], strict=True)]


def for_web(record):
    width, height = record['viewport']
    return {key: {'css': box, 'normalized': normalized([box[attr] for attr in ('x', 'y', 'width', 'height')], width, height)}
            for key, box in record['geometry'].items()}


def figure(path, title):
    return f'<figure><a href="{escape(path)}"><img loading="lazy" src="{escape(path)}" alt="{escape(title)}"></a><figcaption>{escape(title)}</figcaption></figure>'


def index(pairs, previous, capture, artifacts, receipts, extras):
    sections = []
    for pair in pairs:
        gallery = ''.join(figure(pair[key], label) for key, label in [('target', 'Target'), ('previous', 'Previous'), ('new', 'New')])
        name = PurePosixPath(pair['new']).name
        rows = []
        for relative, state in capture.items():
            if PurePosixPath(relative).name == name:
                width, height = state['viewport']
                rows.append(f'<tr><td>{width} × {height} · {state["theme"]}</td><td><a href="previous/{relative}">Previous</a></td><td><a href="new/{relative}">New</a></td></tr>')
        sections.append(f'<section id="s{pair["id"]}"><h2>{pair["id"]} · {escape(pair["title"])}</h2>'
                        f'<div class="gallery">{gallery}</div><p>{escape(pair["deviation"])}</p>'
                        f'<details><summary>Ảnh đáp ứng · {len(rows)} cấu hình</summary><table><tbody>{"".join(rows)}</tbody></table></details>'
                        '<p><a href="geometry-manifest.json">Geometry từng vùng</a> · <a href="audit/TRIPMATE-VISUAL-ACCEPTANCE-MATRIX.md">Tiêu chí và bằng chứng chức năng</a></p></section>')
    nav = ''.join(f'<a href="#s{pair["id"]}">{pair["id"]} · {escape(pair["title"])}</a>' for pair in pairs)
    links = ' · '.join(f'<a href="{path}">{escape(title)}</a>' for path, title in artifacts.items())
    test_links = ''.join(f'<li><a href="{path}">{escape(PurePosixPath(path).stem)}</a></li>' for path in receipts + extras)
    all_captures = []
    for relative, state in capture.items():
        width, height = state['viewport']
        assert relative in previous
        all_captures.append(f'<li>{escape(relative)} · {width} × {height} · <a href="previous/{relative}">Previous</a> · <a href="new/{relative}">New</a></li>')
    return f'''<!doctype html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>TripMate Beta 2 · Visual Restoration Review</title><style>
:root{{color-scheme:dark}}body{{max-width:110rem;margin:auto;padding:clamp(.75rem,2vw,2rem);font:16px/1.55 system-ui,sans-serif;background:#0e1015;color:#f5f6f8}}a{{color:#ffb2a4;text-underline-offset:3px}}nav{{display:flex;gap:.45rem 1.25rem;flex-wrap:wrap}}section{{padding-top:1rem;margin-top:2rem;border-top:1px solid #414553}}.gallery{{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem}}figure{{margin:0;background:#1e222c;border-radius:.75rem;overflow:hidden}}img{{display:block;width:100%;height:auto;max-height:68vh;object-fit:contain}}figcaption,td{{padding:.45rem .65rem}}summary{{cursor:pointer}}details{{margin:.6rem 0}}@media(max-width:700px){{.gallery{{grid-template-columns:minmax(0,1fr)}}}}
</style></head><body><header><h1>TripMate Beta 2 · Visual Restoration Review</h1>
<p>23 màn hình Target, {len(capture)} ảnh Previous và {len(capture)} ảnh New. Bấm ảnh để mở PNG nguyên kích thước.</p><p>{links}</p>
<p>Target ghi theo image-px. Previous và New ghi theo viewport CSS. So hình học theo tỷ lệ chuẩn hóa. Các ảnh dùng fixture và tỷ lệ thiết bị khác nhau được ghi chú cạnh từng cặp.</p></header>
<nav aria-label="Các màn hình kiểm định">{nav}</nav><main>{''.join(sections)}
<section><h2>Biên bản kiểm thử và trạng thái bổ sung</h2><ul>{test_links}</ul></section>
<section><h2>Toàn bộ ảnh</h2><details><summary>{len(capture)} cặp responsive</summary><ul>{''.join(all_captures)}</ul></details></section>
</main></body></html>'''


class AssetLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = set()

    def handle_starttag(self, tag, attrs):
        self.links.update(value for key, value in attrs if key in ('href', 'src') and not value.startswith('#'))


def main():
    source_hash = sha256(SOURCE.read_bytes()).hexdigest()
    frozen = read_json(WORK / 'frozen-source.json')
    assert source_hash == frozen['auditZipSha256']
    assert (WORK / 'review-commit.txt').is_file()
    audit = read_json(CAPTURES / 'dom-audit.json')
    capture = {item['image']: item for item in audit['evidence']}
    assert not audit['captureOnly'] and len(capture) == len(audit['evidence']) == 248
    assert all(not state['issues'] for state in capture.values())
    target_boxes = read_json(DOCS / 'final-visual-targets.json')
    content = {
        'audit/TRIPMATE-BETA2-FINAL-VISUAL-AUDIT.md': DOCS / 'TRIPMATE-BETA2-FINAL-VISUAL-AUDIT.md',
        'audit/TRIPMATE-DESIGN-SYSTEM.md': DOCS / 'TRIPMATE-DESIGN-SYSTEM.md',
        'audit/TRIPMATE-RESPONSIVE-SPEC.md': DOCS / 'TRIPMATE-RESPONSIVE-SPEC.md',
        'audit/TRIPMATE-VISUAL-ACCEPTANCE-MATRIX.md': DOCS / 'TRIPMATE-VISUAL-ACCEPTANCE-MATRIX.md',
        'audit/changed-files.txt': WORK / 'changed-files.txt',
        'audit/review-commit.txt': WORK / 'review-commit.txt',
        'audit/review.patch': WORK / 'review.patch',
    }
    receipts = {f'tests/{path.name}': path for path in sorted((WORK / 'receipts').glob('*.log'))}
    for path in (WORK / 'acceptance/acceptance.json', WORK / 'responsive-regression.json'):
        receipts[f'tests/{path.name}'] = path
    extras = {f'states/{path.name}': path for path in sorted((WORK / 'acceptance').glob('*.png'))}
    with ZipFile(SOURCE) as source, ZipFile(OUTPUT, 'w', compression=ZIP_DEFLATED) as out:
        manifest = json.loads(source.read('screenshot-manifest.json'))
        prior_audit = json.loads(source.read('evidence/web-dom-audit.json'))
        before_geometry = {item['image']: item for item in prior_audit['evidence']}
        previous, screenshots = {}, []
        for item in manifest['screenshots']:
            if item['kind'] == 'baseline':
                continue
            filename = item['file']
            old_png = source.read(filename)
            assert sha256(old_png).hexdigest() == item['sha256']
            if item['kind'] == 'target':
                out.writestr(filename, old_png, compress_type=ZIP_STORED)
                screenshots.append(item)
                continue
            relative = filename.removeprefix('implementation/')
            state = capture[relative]
            new_png = (CAPTURES / relative).read_bytes()
            assert list(png_dimensions(new_png)) == state['viewport'] == before_geometry[relative]['viewport']
            previous[relative] = prior = {**item, 'kind': 'previous', 'file': f'previous/{relative}'}
            new = {**prior, 'kind': 'new', 'file': f'new/{relative}', 'route': {**item['route'], 'path': state['route']},
                   'dpr': state['dpr'], 'theme': state['theme'], 'sha256': sha256(new_png).hexdigest()}
            out.writestr(prior['file'], old_png, compress_type=ZIP_STORED)
            out.writestr(new['file'], new_png, compress_type=ZIP_STORED)
            screenshots.extend((prior, new))
        assert set(previous) == set(capture)
        pairs = []
        for pair in manifest['pairs']:
            relative = pair['implementation'].removeprefix('implementation/')
            bounds = target_boxes['screens'][pair['id']]
            w, h = png_dimensions(source.read(pair['target']))
            pairs.append({'id': pair['id'], 'title': pair['title'], 'target': pair['target'],
                          'previous': f'previous/{relative}', 'new': f'new/{relative}', 'deviation': bounds['note'],
                          'geometry': {'target': {key: {'imagePx': box, 'normalized': normalized(box, w, h)}
                                                  for key, box in bounds['landmarks'].items()},
                                       'previous': for_web(before_geometry[relative]), 'new': for_web(capture[relative])}})
        assert len(pairs) == 23 and len(screenshots) == 519
        write_json(out, 'screenshot-manifest.json', {'previousArchiveSha256': source_hash, 'screenshots': screenshots, 'supplementalTestImages': list(extras)})
        write_json(out, 'geometry-manifest.json', {'coordinateSystem': target_boxes['coordinateSystem'], 'pairs': pairs,
                                                   'responsive': {name: for_web(state) for name, state in capture.items()}})
        write_json(out, 'deviation-register.json', [{'id': p['id'], 'screen': p['title'], 'deviation': p['deviation']} for p in pairs])
        out.write(CAPTURES / 'dom-audit.json', 'audit/new-dom-audit.json')
        for name, path in (content | receipts | extras).items():
            out.write(path, name, compress_type=ZIP_STORED if name.endswith('.png') else ZIP_DEFLATED)
        artifacts = {'screenshot-manifest.json': 'Manifest ảnh', 'geometry-manifest.json': 'Geometry',
                     'deviation-register.json': 'Sai lệch còn lại', **{name: path.stem for name, path in content.items()}}
        page = index(pairs, previous, capture, artifacts, list(receipts), list(extras))
        out.writestr('index.html', page)

    with ZipFile(OUTPUT) as review:
        assert review.testzip() is None
        items = set(review.namelist())
        parser = AssetLinks()
        parser.feed(review.read('index.html').decode('utf-8'))
        assert parser.links <= items
        assert {name for name in items if name.endswith('.png')} <= parser.links
    print(f'{OUTPUT.name}: 23 Target, 248 Previous, 248 New, {len(extras)} supplemental test PNGs; CRC and gallery links verified.')


if __name__ == '__main__':
    main()
