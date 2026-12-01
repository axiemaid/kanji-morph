#!/usr/bin/env python3
"""
Compare all morphology results in output/ — computes NCC + Hu distance.
Called by the server's /api/compare endpoint.
"""
import json, os, sys
import numpy as np, cv2

OUTPUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), 'output')

results = {}
crops = {}

for f in os.listdir(OUTPUT):
    if f.endswith('-morph.json'):
        name = f.replace('-morph.json', '')
        with open(os.path.join(OUTPUT, f)) as fh:
            results[name] = json.load(fh)
    if f.endswith('-crop.png'):
        name = f.replace('-crop.png', '')
        img = cv2.imread(os.path.join(OUTPUT, f), cv2.IMREAD_GRAYSCALE)
        if img is not None:
            crops[name] = img.astype(np.float64)

names = sorted(results.keys())
pairs = []
for i, a in enumerate(names):
    for b in names[i+1:]:
        r = results[a]
        s = results[b]
        huA = np.array(r.get('hu_moments', []))
        huB = np.array(s.get('hu_moments', []))
        hu_dist = float(np.sqrt(np.sum((huA - huB)**2))) if len(huA) == len(huB) and len(huA) > 0 else 0.0

        ncc = None
        if a in crops and b in crops:
            ca = crops[a]
            cb = crops[b]
            if ca.shape != cb.shape:
                h = min(ca.shape[0], cb.shape[0])
                w = min(ca.shape[1], cb.shape[1])
                ca = cv2.resize(ca, (w, h))
                cb = cv2.resize(cb, (w, h))
            na = (ca - ca.mean()) / (ca.std() + 1e-8)
            nb = (cb - cb.mean()) / (cb.std() + 1e-8)
            ncc = float(np.mean(na * nb))

        pairs.append({
            'a': a, 'b': b,
            'ncc': round(ncc, 3) if ncc is not None else None,
            'hu_distance': round(hu_dist, 3),
        })

# Sort by NCC descending (most similar first)
pairs.sort(key=lambda x: -(x['ncc'] if x['ncc'] is not None else -1))

print(json.dumps({'pairs': pairs, 'count': len(names)}))
