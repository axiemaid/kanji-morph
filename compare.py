#!/usr/bin/env python3
"""
Compare all morphology results in output/ — computes NCC (with rotational
refinement) + Hu distance.
Called by the server's /api/compare endpoint.
"""
import json, os, sys
import numpy as np, cv2
from morph import best_ncc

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
        best_angle = None
        if a in crops and b in crops:
            ca = crops[a]
            cb = crops[b]
            ncc, best_angle = best_ncc(ca, cb, angle_range=2.0, angle_step=0.1)

        pairs.append({
            'a': a, 'b': b,
            'ncc': round(ncc, 3) if ncc is not None else None,
            'best_angle': round(best_angle, 2) if best_angle is not None else None,
            'hu_distance': round(hu_dist, 3),
        })

# Sort by NCC descending (most similar first)
pairs.sort(key=lambda x: -(x['ncc'] if x['ncc'] is not None else -1))

print(json.dumps({'pairs': pairs, 'count': len(names)}))
