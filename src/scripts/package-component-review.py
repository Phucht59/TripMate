from hashlib import sha256
from html import escape
from html.parser import HTMLParser
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZIP_DEFLATED, ZIP_STORED, ZipFile
import json
import math
import subprocess


WORK = Path('.local/component-fidelity')
SOURCE = Path('TripMate-Beta2-Visual-Restoration-Review.zip')
OUTPUT = Path('TripMate-Beta2-Component-Fidelity-Final-Review.zip')
DOCS = Path('../report/beta2/design')


def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def dump(value):
    return json.dumps(value, ensure_ascii=False, indent=2) + '\n'


def photo(path, label):
    return f'<figure><a href="{path}"><img src="{path}" alt="{escape(label)}" loading="lazy"></a><figcaption>{escape(label)}</figcaption></figure>'


def card(title, html):
    return f'<section><h2>{escape(title)}</h2>{html}</section>'


def group(paths):
    labels = ['Target', 'Previous', 'New']
    return '<div class="compare">' + ''.join(photo(path, label) for path, label in zip(paths, labels, strict=True)) + '</div>'


def html(title, body):
    return f'''<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>{escape(title)}</title><style>
:root{{color-scheme:dark}}body{{margin:auto;padding:clamp(1rem,2vw,2rem);max-width:106rem;background:#111216;color:#f5f5f7;font:16px/1.5 system-ui,sans-serif}}
a{{color:#ffa597;text-underline-offset:3px}}section{{border-top:1px solid #414149;margin-block:1.5rem;padding-top:.75rem}}.compare{{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1rem;align-items:start}}
figure{{margin:0;background:#232326;padding:.5rem;border-radius:.6rem}}img{{max-width:100%;height:auto;display:block}}figcaption{{margin-top:.45rem}}summary{{cursor:pointer}}
ul{{padding-left:1.4rem}}@media(max-width:820px){{.compare{{grid-template-columns:1fr}}}}
</style><body><main><h1>{escape(title)}</h1>{body}</main></body></html>'''


def load_capture(folder):
    payload = read(folder / 'dom-audit.json')
    assert not payload['captureOnly']
    entries = {row['image']: row for row in payload['evidence']}
    assert len(entries) == len(payload['evidence']) and all(not row['issues'] for row in entries.values())
    return entries


def crop_region(box, width, height):
    x, y, w, h = box
    left, top = max(0, math.floor(x)), max(0, math.floor(y))
    right, bottom = min(width, math.ceil(x+w)), min(height, math.ceil(y+h))
    assert right > left and bottom > top, box
    return dict(left=left, top=top, width=right-left, height=bottom-top)


def web_box(geometry, size):
    box = [geometry[key] for key in ('x', 'y', 'width', 'height')]
    scale = [*size, *size]
    return {'css': geometry, 'normalized': [round(n / s, 5) for n, s in zip(box, scale, strict=True)]}


def typography(item):
    return f'{item["size"]} · {item["weight"]} · line-height {item["line"]}'


def interaction(item):
    active = [f'{key}={value}' for key, value in item['state'].items() if value is not None and value is not False]
    return ', '.join(active) or 'mặc định'


class Links(HTMLParser):
    def __init__(self):
        super().__init__()
        self.files = set()

    def handle_starttag(self, tag, attrs):
        self.files.update(value for name, value in attrs if name in ('href', 'src') and not value.startswith('#'))


def main():
    previous = load_capture(WORK / 'previous')
    new = load_capture(WORK / 'final')
    assert len(new) == 249 and len(previous) == 65
    assert len({tuple(item['viewport']) for item in new.values()}) == 11
    targets = read(DOCS / 'component-fidelity-targets.json')
    commit = (WORK / 'review-commit.txt').read_text(encoding='utf-8-sig').strip()
    with ZipFile(SOURCE) as source, TemporaryDirectory(prefix='tripmate-component-crops-') as temp, ZipFile(OUTPUT, 'w', compression=ZIP_DEFLATED) as archive:
        scratch = Path(temp)
        previous_manifest = json.loads(source.read('geometry-manifest.json'))
        target_meta = {row['file']: row for row in json.loads(source.read('screenshot-manifest.json'))['screenshots'] if row['kind'] == 'target'}
        file_paths = {}

        def image(name, payload):
            if name not in file_paths:
                archive.writestr(name, payload, compress_type=ZIP_STORED)
                path = scratch / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_bytes(payload)
                file_paths[name] = path
            return name

        records, screen_cards, board_cards, crops = [], [], [], []
        pairs = {pair['id']: pair for pair in previous_manifest['pairs']}
        for number, pair in pairs.items():
            target = image(pair['target'], source.read(pair['target']))
            image(pair['new'].replace('new/', 'previous/', 1), source.read(pair['new']))
            current = image(pair['new'], (WORK / 'final' / pair['new'][4:]).read_bytes())
            screen_cards.append(card(number + ' · ' + pair['title'], group([target, pair['new'].replace('new/', 'previous/', 1), current])))
        for index, (title, target_id, screen, component, target_bounds, material, deviation) in enumerate(targets['components'], 1):
            pair = pairs[target_id]
            relative = pair['new'][4:]
            assert relative.split('/')[-1] == screen + '.png'
            p, n = previous[relative], new[relative]
            old_box = p['geometry'].get(component)
            new_box = n['geometry'][component]
            if old_box is None and component == 'secondaryActivity':
                # The first Before pass measured only the selected row. Locate its adjacent unselected row in that PNG.
                row = p['geometry']['row']
                old_box = {**row, 'componentId': component, 'selector': '.tm-plan-row:not([data-current=true])',
                           'x': 628, 'y': 422, 'width': 755, 'height': 72,
                           'basis': 'Previous unselected bounds estimated from its raster. Common row type read from adjacent DOM row.',
                           'state': {'current': 'false', 'pressed': 'false'}}
                deviation += ' Previous unselected bounds were located in the PNG. Previous typography uses the shared row style.'
            assert old_box is not None, component
            magnitude = target_meta[pair['target']]['imageSize']
            target_size = [magnitude['width'], magnitude['height']]
            target_px = [val*scale for val, scale in zip(target_bounds, [*target_size, *target_size], strict=True)]
            output_paths = []
            for kind, bounds, size, path in [('target', target_px, target_size, pair['target']),
                ('previous', [old_box[k] for k in ('x','y','width','height')], p['viewport'], 'previous/' + relative),
                ('new', [new_box[k] for k in ('x','y','width','height')], n['viewport'], pair['new'])]:
                output = f'boards/{index:02}-{kind}.png'
                input_path = (WORK / 'previous' / relative).resolve() if kind == 'previous' else file_paths[path]
                crops.append(dict(input=str(input_path), output=str(scratch / output), region=crop_region(bounds, *size)))
                output_paths.append(output)
            records.append(dict(component=title, screen=target_id, pictures=output_paths, referenceMaterial=material,
                                target={'normalized':target_bounds,'imageSpace':target_px}, previous=web_box(old_box, p['viewport']),
                                new=web_box(new_box, n['viewport']), deviation=deviation))
            sizes = f'Target raster {target_px[2]:.0f} × {target_px[3]:.0f} image px · Previous {old_box["width"]:.0f} × {old_box["height"]:.0f} CSS px · New {new_box["width"]:.0f} × {new_box["height"]:.0f} CSS px'
            text_key = {'post': 'body', 'discussion': 'body', 'identity': 'name', 'amount': 'amountControl'}.get(component)
            prior_type = p['geometry'].get(text_key, old_box)
            current_type = n['geometry'].get(text_key, new_box)
            board_cards.append(card(title, group(output_paths) + f'<p>{escape(sizes)}</p>'
                f'<p>{escape(material)}. {escape(deviation)}</p><p>Typography Web · Previous {typography(prior_type)} · New {typography(current_type)}.</p>'
                f'<p>Trạng thái Web quan sát được · Previous {escape(interaction(old_box))} · New {escape(interaction(new_box))}.</p>'))

        assert len(records) == 20
        crop_plan = scratch / 'crop-plan.json'
        crop_plan.write_text(dump(crops), encoding='utf-8')
        subprocess.run(['node', 'scripts/crop-component-review.cjs', str(crop_plan)], check=True)
        for crop in crops:
            name = Path(crop['output']).relative_to(scratch).as_posix()
            archive.write(crop['output'], name, compress_type=ZIP_STORED)
            file_paths[name] = Path(crop['output'])
        files = []
        for name in new:
            image('new/' + name, (WORK / 'final' / name).read_bytes())
            files.append(f'<li><a href="new/{name}">{escape(name)}</a></li>')
        resources = {f'docs/{name}': DOCS / name for name in ['TRIPMATE-COMPONENT-FIDELITY-REPORT.md', 'TRIPMATE-COMPONENT-ACCEPTANCE-MATRIX.md', 'TRIPMATE-FUNCTIONAL-GAP-REGISTER.md']}
        resources.update({f'tests/{p.name}': p for p in (WORK / 'tests').glob('*.log')})
        resources['tests/acceptance.json'] = WORK / 'acceptance/acceptance.json'
        resources['tests/responsive.json'] = WORK / 'responsive.json'
        resources.update({f'audit/{name}': WORK / name for name in ['review-commit.txt', 'changed-files.txt', 'review.patch']})
        for state in (WORK / 'acceptance').glob('*.png'):
            resources[f'states/{state.name}'] = state
        for asset, path in resources.items():
            archive.write(path, asset)
            if path.suffix == '.png':
                file_paths[asset] = path
        archive.writestr('geometry-manifest.json', dump({'coordinateNote': targets['method'], 'boards': records, 'previous': previous, 'new': new}))
        archive.writestr('image-manifest.json', dump({name: sha256(path.read_bytes()).hexdigest() for name, path in file_paths.items()}))
        archive.writestr('components.html', html('TripMate · Component Comparison', '<p><a href="index.html">Về bảng màn hình</a> · <a href="geometry-manifest.json">Số đo, styles và trạng thái</a></p>'
            '<p>Các PNG được cắt độc lập ở độ phân giải gốc. Mở từng ảnh để kiểm tra chi tiết. Tỷ lệ chuẩn hóa dùng để so hình học. DPI, token và CSS typography của Target không suy ra từ raster.</p>' + ''.join(board_cards)))
        links = ''.join(f'<li><a href="{path}">{escape(path)}</a></li>' for path in sorted(resources))
        archive.writestr('index.html', html('TripMate Beta 2 · UI Review Gate', f'<p>{escape(commit)}</p><p><a href="components.html">20 bảng component</a> · '
            '<a href="geometry-manifest.json">Geometry manifest</a> · <a href="image-manifest.json">Image hashes</a></p>' + ''.join(screen_cards) +
            card('Responsive evidence', '<details><summary>249 ảnh từ phiên Web local</summary><ul>' + ''.join(files) + '</ul></details>') +
            card('Báo cáo, kiểm thử và source snapshot', '<ul>' + links + '</ul>')))
    with ZipFile(OUTPUT) as archive:
        assert archive.testzip() is None
        pngs = {name for name in archive.namelist() if name.endswith('.png')}
        linked = set()
        for page in ('index.html', 'components.html'):
            parser = Links()
            parser.feed(archive.read(page).decode('utf-8'))
            linked |= parser.files
        assert linked <= set(archive.namelist()) and pngs <= linked
    print(f'{OUTPUT.name} · 23 screen comparisons, 20 component boards, {len(pngs)} PNG files')


if __name__ == '__main__':
    main()
