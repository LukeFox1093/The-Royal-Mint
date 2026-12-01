#!/usr/bin/env python3
"""Download CC0 models from Poly Haven and embed them in assets/assets.js.

Each model is fetched as a 1k glTF, its textures are resized and converted
to WebP, and it is packed into a single .glb (base64) under ASSETS.models.

Needs network access to api.polyhaven.com and dl.polyhaven.org, and
glTF-Transform's CLI (`npm i -g @gltf-transform/cli`, or set GLTF_TRANSFORM
to its path).

Usage: python3 tools/fetch_polyhaven.py model_id[:texture_size[:simplify_ratio]] ...
       e.g. python3 tools/fetch_polyhaven.py bench_vice_01 large_castle_door:1024
"""
import base64, json, os, subprocess, sys, tempfile, urllib.request

ROOT = os.path.join(os.path.dirname(__file__), '..')
ASSETS = os.path.join(ROOT, 'assets', 'assets.js')
PRE = '(window.RMS = window.RMS || {}).ASSETS = '
GT = os.environ.get('GLTF_TRANSFORM', 'gltf-transform')


def get(url):
    with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': 'rms-asset-fetch'}), timeout=120) as r:
        return r.read()


def fetch(model_id, size, work, simplify=None):
    files = json.loads(get(f'https://api.polyhaven.com/files/{model_id}'))
    g = files['gltf']['1k']['gltf']
    d = os.path.join(work, model_id)
    os.makedirs(os.path.join(d, 'textures'), exist_ok=True)
    src = os.path.join(d, os.path.basename(g['url']))
    open(src, 'wb').write(get(g['url']))
    for rel, info in g['include'].items():
        open(os.path.join(d, rel), 'wb').write(get(info['url']))
    out = os.path.join(d, model_id + '.glb')
    steps = [
        [GT, 'resize', src, out, '--width', str(size), '--height', str(size)],
        [GT, 'webp', out, out, '--quality', '82'],
        [GT, 'dedup', out, out],
        [GT, 'prune', out, out],
    ]
    if simplify:
        steps += [[GT, 'weld', out, out], [GT, 'simplify', out, out, '--ratio', str(simplify), '--error', '0.01']]
    for s in steps:
        subprocess.run(s, check=True, stdout=subprocess.DEVNULL)
    return open(out, 'rb').read()


def main():
    args = sys.argv[1:]
    if not args:
        print(__doc__); sys.exit(1)
    text = open(ASSETS).read()
    data = json.loads(text[len(PRE):-2])
    with tempfile.TemporaryDirectory() as work:
        for a in args:
            mid, sz, simp = (a.split(':') + ['', ''])[:3]
            glb = fetch(mid, int(sz or 512), work, float(simp) if simp else None)
            data['models'][mid] = base64.b64encode(glb).decode()
            print(f'{mid}: {len(glb) / 1024:.0f} KB')
    open(ASSETS, 'w').write(PRE + json.dumps(data) + ';\n')


if __name__ == '__main__':
    main()
