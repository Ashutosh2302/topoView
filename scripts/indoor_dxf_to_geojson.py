"""
Indoor DXF → GeoJSON converter for DDA Poorvi Delhi Khel Parisar.
Parses the internal building survey DXF and outputs dda_indoor.json.
Coordinates are UTM Zone 43N (EPSG:32643) → WGS84; the indoor modal
centres its map on the data bbox so the offset from the topo map doesn't matter.
"""

import json, re, math, os
import ezdxf
from pyproj import Transformer

DXF_PATH = "/Users/ashutoshbansal/Desktop/survey/Final Internal Survey with Area of PDKP_25.09.2026.dxf"
OUT_PATH  = "/Users/ashutoshbansal/Desktop/survey/src/data/dda_indoor.json"

transformer = Transformer.from_crs("EPSG:32643", "EPSG:4326", always_xy=True)

# Offset to align indoor survey with topo site (indoor center is ~114m W, ~286m N of topo buildings)
def to_wgs84(x, y):
    lon, lat = transformer.transform(x, y)
    return [round(lon, 7), round(lat, 7)]

def centroid(pts):
    xs = [p[0] for p in pts]; ys = [p[1] for p in pts]
    return (sum(xs)/len(xs), sum(ys)/len(ys))

def dist2d(a, b):
    return math.hypot(a[0]-b[0], a[1]-b[1])

def polygon_area_utm(pts):
    """Shoelace formula — returns area in sqm (UTM coords)."""
    n = len(pts)
    area = 0.0
    for i in range(n):
        j = (i + 1) % n
        area += pts[i][0] * pts[j][1]
        area -= pts[j][0] * pts[i][1]
    return abs(area) / 2.0

MAX_ROOM_AREA_SQM = 8000  # discard polygons larger than this (site boundaries, not rooms)

# ── Load DXF ──────────────────────────────────────────────────────────────────
doc = ezdxf.readfile(DXF_PATH)
msp = doc.modelspace()

# ── Collect TEXT entities ─────────────────────────────────────────────────────
SKIP_TEXT = {'w', 'W', 'G', 'g'}
room_name_texts = []
area_texts      = []

for e in msp:
    if e.dxftype() != 'TEXT':
        continue
    raw = e.dxf.text.strip()
    if not raw or raw in SKIP_TEXT:
        continue
    pos = (e.dxf.insert.x, e.dxf.insert.y)

    if raw.lower().startswith('area-'):
        m = re.search(r'[\d.]+', raw[5:])
        if m:
            area_texts.append({"area_sqm": float(m.group()), "pos": pos})
        continue

    if 'measured internal' in raw.lower():
        continue

    room_name_texts.append({"text": raw, "pos": pos})

print(f"Room/building name texts: {len(room_name_texts)}")
print(f"Area texts: {len(area_texts)}")
for t in room_name_texts:
    print(f"  {t['text']!r}")

# ── Collect polyline features ─────────────────────────────────────────────────
ROOM_LAYERS   = {'area', 'area2', '0', 'Building Commercial', 'Semi Pakka Building'}
DOOR_LAYERS   = {'GATE'}
WINDOW_LAYERS = {'window'}
STAIR_LAYERS  = {'Stair'}
WALL_LAYERS   = {'area', 'area2', '0', 'Building Commercial', 'Semi Pakka Building',
                 'Building P House', 'Shed'}

rooms   = []
doors   = []
windows = []
stairs  = []
walls   = []

for e in msp:
    if e.dxftype() != 'LWPOLYLINE':
        continue
    layer = e.dxf.layer
    pts_raw = [(p[0], p[1]) for p in e.get_points()]
    if len(pts_raw) < 2:
        continue

    wgs = [to_wgs84(x, y) for x, y in pts_raw]

    if e.is_closed and len(pts_raw) >= 3:
        if wgs[0] != wgs[-1]:
            wgs.append(wgs[0])
        geom = {"type": "Polygon", "coordinates": [wgs]}

        if layer in ROOM_LAYERS:
            area_sqm = polygon_area_utm(pts_raw)
            if area_sqm > MAX_ROOM_AREA_SQM:
                continue  # site boundary, not a room
            rooms.append({"geom": geom, "utm_center": centroid(pts_raw)})
        elif layer in DOOR_LAYERS:
            doors.append(geom)
        elif layer in WINDOW_LAYERS:
            windows.append(geom)
        elif layer in STAIR_LAYERS:
            stairs.append(geom)
    else:
        if layer in WALL_LAYERS and len(wgs) >= 2:
            walls.append({"type": "LineString", "coordinates": wgs})

print(f"\nRoom polygons:  {len(rooms)}")
print(f"Door polygons:  {len(doors)}")
print(f"Window polys:   {len(windows)}")
print(f"Stair polys:    {len(stairs)}")
print(f"Wall lines:     {len(walls)}")

# ── Assign nearest room name + area to each room polygon ─────────────────────
BUILDING_NAMES = {
    'Badminton Hall', 'GYM/ YOGA', 'Swimming Pool Building', 'Admin Building',
    'Squash Court', 'Cafe Building', 'Electrical Room', 'DG Room',
    'Panel Room', 'Water Plant', 'Old Gym',
}

for room in rooms:
    cx, cy = room['utm_center']

    # Nearest name text (within 300m UTM)
    best, best_d = None, float('inf')
    for t in room_name_texts:
        d = dist2d((cx, cy), t['pos'])
        if d < best_d:
            best_d, best = d, t['text']
    room['name'] = best if best_d < 300 else 'Space'

    # Nearest area text (within 150m UTM)
    best_a, best_da = None, float('inf')
    for t in area_texts:
        d = dist2d((cx, cy), t['pos'])
        if d < best_da:
            best_da, best_a = d, t['area_sqm']
    room['area_sqm'] = best_a if best_da < 150 else None

def building_for(name):
    if not name:
        return 'Unknown'
    for bn in BUILDING_NAMES:
        if bn.lower() in name.lower():
            return bn
    return name

# ── Mark primary label room per name (largest polygon) ───────────────────────
# Group rooms by name; within each group only the largest gets is_label_room=True
from collections import defaultdict
name_groups = defaultdict(list)
for room in rooms:
    name_groups[room['name']].append(room)

for group in name_groups.values():
    largest = max(group, key=lambda r: polygon_area_utm(
        [(c[0], c[1]) for c in r['geom']['coordinates'][0]]
    ))
    for room in group:
        room['is_label_room'] = (room is largest)

# ── Build GeoJSON features ────────────────────────────────────────────────────
features = []

for room in rooms:
    name = room['name']
    props = {
        "feature_type":   "room",
        "name":           name,
        "area_sqm":       room['area_sqm'],
        "building":       building_for(name),
        "complex":        "DDA Poorvi Delhi Khel Parisar",
        "is_label_room":  room['is_label_room'],
    }
    features.append({"type": "Feature", "geometry": room['geom'], "properties": props})

for geom in doors:
    features.append({"type": "Feature", "geometry": geom,
                     "properties": {"feature_type": "door"}})

for geom in windows:
    features.append({"type": "Feature", "geometry": geom,
                     "properties": {"feature_type": "window"}})

for geom in stairs:
    features.append({"type": "Feature", "geometry": geom,
                     "properties": {"feature_type": "stair"}})

for geom in walls:
    features.append({"type": "Feature", "geometry": geom,
                     "properties": {"feature_type": "wall"}})

with open(OUT_PATH, 'w') as f:
    json.dump({"type": "FeatureCollection", "features": features}, f)

print(f"\nWrote {len(features)} features → {OUT_PATH}")
by_type = {}
for feat in features:
    t = feat['properties']['feature_type']
    by_type[t] = by_type.get(t, 0) + 1
for k, v in sorted(by_type.items()):
    print(f"  {k:<10} {v}")

print("\nRoom assignments:")
for r in rooms:
    print(f"  {r['name']!r:35}  area={r['area_sqm']} sqm")
