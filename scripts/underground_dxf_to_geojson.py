"""
Utility DXF → GeoJSON converter for DDA Poorvi Delhi Khel Parisar.
Converts UTM Zone 43N (EPSG:32643) → WGS84 (EPSG:4326).
LEADER arrowheads point at utility lines; associated MTEXT has "Type\nDep=Xm".
We match each polyline to its nearest leader arrowhead and store the annotation.
"""

import json, math, re
import ezdxf
from pyproj import Transformer

DXF_PATH = "/Users/ashutoshbansal/Desktop/survey/Poorvi Delhi Khel Parisar Utility Drawing-27.09.2026.dxf"
OUT_PATH  = "/Users/ashutoshbansal/Desktop/survey/src/data/dda_underground.json"

transformer = Transformer.from_crs("EPSG:32643", "EPSG:4326", always_xy=True)

def to_wgs84(x, y):
    lon, lat = transformer.transform(x, y)
    return [round(lon, 7), round(lat, 7)]

def dist2d(ax, ay, bx, by):
    return math.hypot(ax - bx, ay - by)

# DXF layer → asset_type (use DXF layer name as the type, no invented labels)
LAYER_MAP = {
    'UTILITIES WATER':      'water_pipe',
    'Utility Sewer Line':   'drainage',
    'DRAIN':                'drainage',
    'UTILITIES ELECTRICAL': 'electrical_conduit',
    'UTILITIES   UC LINE':  'electrical_conduit',
    'Metalic Cable':        'metallic_cable',   # DXF says "Metalic", we just fix the typo
}

# Display labels use the DXF annotation text (from MTEXT), not invented names
FALLBACK_LABELS = {
    'water_pipe':         'Water Line',
    'drainage':           'Sewer / Drain',
    'electrical_conduit': 'Electric Line',
    'metallic_cable':     'Metallic Cable',
}

doc = ezdxf.readfile(DXF_PATH)
msp = doc.modelspace()

# ── Build annotation lookup from LEADER + MTEXT pairs ────────────────────────
leaders = [e for e in msp if e.dxftype() == 'LEADER']
mtexts  = [e for e in msp if e.dxftype() == 'MTEXT']

annotations = []  # { ax, ay, depth_m }

for leader in leaders:
    verts = list(leader.vertices)
    if len(verts) < 2:
        continue
    ax, ay = verts[0][0], verts[0][1]   # arrowhead → points at the line
    tx, ty = verts[-1][0], verts[-1][1]  # tail → near the MTEXT

    best_m, best_d = None, float('inf')
    for m in mtexts:
        ins = m.dxf.insert
        d = dist2d(tx, ty, ins[0], ins[1])
        if d < best_d:
            best_d, best_m = d, m

    if best_m is None or best_d > 50:
        continue

    raw = best_m.plain_text().strip()
    depth_m = None
    match = re.search(r'[Dd]ep\s*=\s*([\d.]+)', raw)
    if match:
        depth_m = float(match.group(1))

    annotations.append({'ax': ax, 'ay': ay, 'depth_m': depth_m})

print(f'Annotations extracted: {len(annotations)}')

def nearest_annotation(pts_raw, threshold=30):
    best, best_d = None, float('inf')
    for ann in annotations:
        for px, py in pts_raw:
            d = dist2d(px, py, ann['ax'], ann['ay'])
            if d < best_d:
                best_d, best = d, ann
    return best if best_d <= threshold else None

# ── Parse polylines ───────────────────────────────────────────────────────────
features = []
counters = {}

for e in msp:
    if e.dxftype() != 'LWPOLYLINE':
        continue
    layer = e.dxf.layer
    asset_type = LAYER_MAP.get(layer)
    if not asset_type:
        continue

    pts_raw = [(p[0], p[1]) for p in e.get_points()]
    if len(pts_raw) < 2:
        continue

    pts = [to_wgs84(x, y) for x, y in pts_raw]

    if e.is_closed and len(pts) >= 3 and pts[0] != pts[-1]:
        pts.append(pts[0])
        geom = {"type": "Polygon", "coordinates": [pts]}
    else:
        geom = {"type": "LineString", "coordinates": pts}

    counters[asset_type] = counters.get(asset_type, 0) + 1

    ann = nearest_annotation(pts_raw)
    depth_m = ann['depth_m'] if ann else None
    base = FALLBACK_LABELS.get(asset_type, asset_type)
    map_label = f"{base} • {depth_m}m" if depth_m is not None else base

    features.append({
        "type": "Feature",
        "geometry": geom,
        "properties": {
            "asset_type": asset_type,
            "dxf_layer":  layer,
            "depth_m":    depth_m,
            "map_label":  map_label,
            "complex":    "DDA Poorvi Delhi Khel Parisar",
        },
    })

with open(OUT_PATH, 'w') as f:
    json.dump({"type": "FeatureCollection", "features": features}, f)

print(f"Wrote {len(features)} features → {OUT_PATH}")
for k, v in sorted(counters.items()):
    print(f"  {k:<25} {v}")
