"""
Indoor Drawing DXF → GeoJSON converter for DDA Poorvi Delhi Khel Parisar.
Extracts rooms, doors, windows, and walls from the internal floor plan DXF.
Coordinates: UTM Zone 43N (EPSG:32643) → WGS84 (EPSG:4326).

Layers in DXF:
  area       → room boundary polygons
  GATE       → interior doors (LWPOLYLINE arcs)
  window     → windows (LINE / LWPOLYLINE)
  0          → structural walls (LINE / LWPOLYLINE — skips DIMENSION/LEADER/ARC)
  Text       → room name labels
  Area Text  → room area labels (e.g. "Area-437.33 SQM.")
"""

import json, os, re
import ezdxf
from pyproj import Transformer
from shapely.geometry import Point, Polygon, LineString
from shapely.ops import unary_union

DXF_PATH = "/Users/ashutoshbansal/Desktop/survey/Poorvi Delhi Khel Parisar Internal Drawing.dxf"
OUT_DIR  = "/Users/ashutoshbansal/Desktop/survey/src/data"

transformer     = Transformer.from_crs("EPSG:32643", "EPSG:4326", always_xy=True)
inv_transformer = Transformer.from_crs("EPSG:4326", "EPSG:32643", always_xy=True)

def utm_to_lnglat(x, y):
    lon, lat = transformer.transform(x, y)
    return [round(lon, 7), round(lat, 7)]

def pts_to_lnglat(points):
    return [utm_to_lnglat(p[0], p[1]) for p in points]

doc = ezdxf.readfile(DXF_PATH)
msp = doc.modelspace()

# ── Step 1: collect Text labels (room names) ──────────────────────────────
SKIP_TEXTS = {
    "W", "G", "w", "g",
    "Poorvi Delhi Khel Parisar Internal Drawing",
}
SKIP_PATTERNS = [
    r"^\d+\.\d+$",          # pure dimensions like "3.500"
    r"^Pier\s+Round",       # structural notes
    r"^Area-",              # area labels handled separately
    r"^Total\s+Area",
]

def is_meaningful(txt):
    if txt in SKIP_TEXTS:
        return False
    if len(txt) < 2:
        return False
    for pat in SKIP_PATTERNS:
        if re.match(pat, txt, re.IGNORECASE):
            return False
    return True

# Collect all meaningful text labels with their UTM positions
text_labels = []   # (text, utm_x, utm_y, height)
for e in msp:
    if e.dxftype() != "TEXT":
        continue
    txt = e.dxf.text.strip()
    if e.dxf.layer not in ("Text",):
        continue
    if not is_meaningful(txt):
        continue
    h = e.dxf.height if hasattr(e.dxf, "height") else 0
    text_labels.append((txt, e.dxf.insert.x, e.dxf.insert.y, h))

# Collect area text labels (sqm values)
area_texts = []    # (sqm_value, utm_x, utm_y, shapely_point)
for e in msp:
    if e.dxftype() != "TEXT" or e.dxf.layer != "Area Text":
        continue
    txt = e.dxf.text.strip()
    m = re.search(r"[\d.]+", txt)
    if m:
        try:
            sqm = float(m.group())
            area_texts.append((sqm, e.dxf.insert.x, e.dxf.insert.y,
                               Point(e.dxf.insert.x, e.dxf.insert.y)))
        except ValueError:
            pass

print(f"Text labels collected:  {len(text_labels)}")
print(f"Area labels collected:  {len(area_texts)}")

# ── Step 2: extract room polygons from 'area' layer ───────────────────────
def find_nearest_text(cx, cy, labels, max_dist=30):
    """Return the text label nearest to (cx,cy) within max_dist metres."""
    best, best_d = None, float("inf")
    for txt, tx, ty, h in labels:
        d = ((tx - cx) ** 2 + (ty - cy) ** 2) ** 0.5
        if d < best_d:
            best_d, best = d, txt
    return best if best_d <= max_dist else None

def find_area_sqm(poly_utm):
    """Return sqm from the Area Text entity whose point falls inside poly_utm."""
    for sqm, ax, ay, pt in area_texts:
        if poly_utm.contains(pt):
            return sqm
    # fallback: nearest area text within 20m
    cx, cy = poly_utm.centroid.x, poly_utm.centroid.y
    best, best_d = None, float("inf")
    for sqm, ax, ay, pt in area_texts:
        d = ((ax - cx) ** 2 + (ay - cy) ** 2) ** 0.5
        if d < best_d:
            best_d, best = d, sqm
    return best if best_d <= 20 else None

# Building name anchors: h=2.50 texts act as building section headers
# Multi-word building names split across multiple entities are joined by proximity
BUILDING_ANCHORS = []
for txt, tx, ty, h in text_labels:
    if h >= 2.0:
        BUILDING_ANCHORS.append((txt, tx, ty))

def find_building(cx, cy):
    """Return the nearest building anchor name for a room at (cx,cy)."""
    best, best_d = "Unknown", float("inf")
    for name, bx, by in BUILDING_ANCHORS:
        d = ((bx - cx) ** 2 + (by - cy) ** 2) ** 0.5
        if d < best_d:
            best_d, best = d, name
    return best

room_features = []
for e in msp:
    if e.dxftype() != "LWPOLYLINE" or e.dxf.layer != "area":
        continue
    raw_pts = [(p[0], p[1]) for p in e.get_points()]
    if len(raw_pts) < 3:
        continue
    try:
        poly_utm = Polygon(raw_pts)
        if not poly_utm.is_valid or poly_utm.area < 1:
            continue
    except Exception:
        continue

    cx, cy = poly_utm.centroid.x, poly_utm.centroid.y
    lnglat_coords = pts_to_lnglat(raw_pts)
    if lnglat_coords[0] != lnglat_coords[-1]:
        lnglat_coords.append(lnglat_coords[0])

    name    = find_nearest_text(cx, cy, text_labels, max_dist=40) or "Room"
    sqm     = find_area_sqm(poly_utm)
    building = find_building(cx, cy)

    room_features.append({
        "type": "Feature",
        "geometry": {"type": "Polygon", "coordinates": [lnglat_coords]},
        "properties": {
            "feature_type": "room",
            "name":         name,
            "area_sqm":     sqm,
            "building":     building,
            "complex":      "DDA Poorvi Delhi Khel Parisar",
        },
    })

print(f"Room polygons extracted: {len(room_features)}")

# ── Step 3: extract doors from 'GATE' layer ───────────────────────────────
door_features = []
for e in msp:
    if e.dxftype() != "LWPOLYLINE" or e.dxf.layer != "GATE":
        continue
    pts = [(p[0], p[1]) for p in e.get_points()]
    if len(pts) < 2:
        continue
    coords = pts_to_lnglat(pts)
    if e.is_closed and len(coords) >= 3:
        if coords[0] != coords[-1]:
            coords.append(coords[0])
        geom = {"type": "Polygon", "coordinates": [coords]}
    else:
        geom = {"type": "LineString", "coordinates": coords}

    door_features.append({
        "type": "Feature",
        "geometry": geom,
        "properties": {
            "feature_type": "door",
            "complex":      "DDA Poorvi Delhi Khel Parisar",
        },
    })

print(f"Door features extracted: {len(door_features)}")

# ── Step 4: extract windows from 'window' layer ───────────────────────────
window_features = []
for e in msp:
    if e.dxf.layer != "window":
        continue
    if e.dxftype() == "LINE":
        try:
            s, end = e.dxf.start, e.dxf.end
            coords = [utm_to_lnglat(s.x, s.y), utm_to_lnglat(end.x, end.y)]
            window_features.append({
                "type": "Feature",
                "geometry": {"type": "LineString", "coordinates": coords},
                "properties": {"feature_type": "window", "complex": "DDA Poorvi Delhi Khel Parisar"},
            })
        except Exception:
            pass
    elif e.dxftype() == "LWPOLYLINE":
        pts = [(p[0], p[1]) for p in e.get_points()]
        if len(pts) >= 2:
            coords = pts_to_lnglat(pts)
            window_features.append({
                "type": "Feature",
                "geometry": {"type": "LineString", "coordinates": coords},
                "properties": {"feature_type": "window", "complex": "DDA Poorvi Delhi Khel Parisar"},
            })

print(f"Window features extracted: {len(window_features)}")

# ── Step 5: extract walls from layer '0' (LINE + LWPOLYLINE only) ─────────
wall_features = []
WALL_SKIP_TYPES = {"DIMENSION", "LEADER", "ARC", "CIRCLE", "TEXT", "MTEXT", "INSERT"}

for e in msp:
    if e.dxf.layer != "0":
        continue
    if e.dxftype() in WALL_SKIP_TYPES:
        continue
    try:
        if e.dxftype() == "LINE":
            s, end = e.dxf.start, e.dxf.end
            coords = [utm_to_lnglat(s.x, s.y), utm_to_lnglat(end.x, end.y)]
            wall_features.append({
                "type": "Feature",
                "geometry": {"type": "LineString", "coordinates": coords},
                "properties": {"feature_type": "wall", "complex": "DDA Poorvi Delhi Khel Parisar"},
            })
        elif e.dxftype() == "LWPOLYLINE":
            pts = [(p[0], p[1]) for p in e.get_points()]
            if len(pts) >= 2:
                coords = pts_to_lnglat(pts)
                if e.is_closed and len(coords) >= 3:
                    if coords[0] != coords[-1]:
                        coords.append(coords[0])
                    geom = {"type": "Polygon", "coordinates": [coords]}
                else:
                    geom = {"type": "LineString", "coordinates": coords}
                wall_features.append({
                    "type": "Feature",
                    "geometry": geom,
                    "properties": {"feature_type": "wall", "complex": "DDA Poorvi Delhi Khel Parisar"},
                })
    except Exception:
        pass

print(f"Wall features extracted:   {len(wall_features)}")

# ── Step 6: write output ──────────────────────────────────────────────────
all_features = room_features + door_features + window_features + wall_features

os.makedirs(OUT_DIR, exist_ok=True)

with open(f"{OUT_DIR}/dda_indoor.json", "w") as f:
    json.dump({"type": "FeatureCollection", "features": all_features}, f)

print(f"\nTotal features:          {len(all_features)}")
print(f"Output: {OUT_DIR}/dda_indoor.json")

print("\nRoom breakdown:")
for feat in room_features:
    p = feat["properties"]
    sqm = f"{p['area_sqm']:.2f} sqm" if p["area_sqm"] else "?"
    print(f"  {p['name']:<30}  {sqm:<15}  building: {p['building']}")
