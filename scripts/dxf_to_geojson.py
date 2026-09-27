"""
DXF → GeoJSON converter for DDA Poorvi Delhi Khel Parisar.
Converts UTM Zone 43N (EPSG:32643) → WGS84 (EPSG:4326).
Uses compound wall polygon as the site boundary — any feature whose
representative point does NOT fall within the boundary + buffer is dropped,
eliminating all legend/annotation elements placed outside the site.
"""

import json, os
import ezdxf
from pyproj import Transformer
from shapely.geometry import Point, LineString, Polygon, MultiPolygon
from shapely.ops import unary_union

DXF_PATH = "/Users/ashutoshbansal/Desktop/survey/Poorvi Delhi Khel Parisar-26.dxf"
OUT_DIR  = "/Users/ashutoshbansal/Desktop/survey/src/data"

transformer = Transformer.from_crs("EPSG:32643", "EPSG:4326", always_xy=True)

def utm_to_lnglat(x, y):
    lon, lat = transformer.transform(x, y)
    return [round(lon, 7), round(lat, 7)]

# ── Layer map ──────────────────────────────────────────────────────────────
LAYER_MAP = {
    # Boundary
    "Compound Wall":              ("compound_wall",      "topo"),
    # Buildings / structures
    "Building Residency":         ("building",           "topo"),
    "Building Commercial":        ("building",           "topo"),
    "Building UC":                ("building",           "topo"),
    "Building _Glass":            ("building",           "topo"),
    "Semi Pucca Building":        ("building",           "topo"),
    "Pump House":                 ("building",           "topo"),
    "Shed":                       ("building",           "topo"),
    "Toilet":                     ("building",           "topo"),
    "Temple":                     ("building",           "topo"),
    "Police Station":             ("building",           "topo"),
    "Tekando Room":               ("building",           "topo"),
    "Electric Room":              ("building",           "topo"),
    "Temprorary Shop":            ("building",           "topo"),
    "Under Copnstruction Work":   ("building",           "topo"),
    # Roads & paths
    "Existing Matellaed Road":    ("road",               "topo"),
    "PCC Road":                   ("road",               "topo"),
    "Unmetalled Road":            ("road",               "topo"),
    "Cart Tracks":                ("road",               "topo"),
    "Road Centre":                ("road",               "topo"),
    "Divider":                    ("road",               "topo"),
    "Underpass Road.":            ("road",               "topo"),
    "Subway":                     ("road",               "topo"),
    "Footpath":                   ("footpath",           "topo"),
    "Ramp":                       ("ramp",               "topo"),
    # Fences / walls
    "Fence Wire":                 ("fence",              "topo"),
    "Draft Wall":                 ("fence",              "topo"),
    "Retaining Wall":             ("fence",              "topo"),
    # Gates
    "Gate":                       ("gate",               "topo"),
    # Sports & recreation
    "Tennis Court":               ("tennis_court",       "topo"),
    "Badminton Court":            ("badminton_court",    "topo"),
    "Cricket Ground":             ("cricket_ground",     "topo"),
    "Volleyball Play Groud":      ("volleyball_court",   "topo"),
    "Foofball Ground":            ("sports_court",       "topo"),
    "Sketing Area":               ("skating_area",       "topo"),
    "Basket Ball  Playground":    ("basketball_court",   "topo"),
    "Kabaddi Khel Ground":        ("sports_court",       "topo"),
    "Sports Game":                ("sports_court",       "topo"),
    "Play Ground":                ("playground",         "topo"),
    "Gym Area":                   ("gym",                "topo"),
    "Yoga Area":                  ("yoga_area",          "topo"),
    "Swimming Poll":              ("swimming_pool",      "topo"),
    # Greenery
    "Green_Belt":                 ("green_belt",         "topo"),
    "Nursery":                    ("green_belt",         "topo"),
    "Park-Garden":                ("park",               "topo"),
    "Tree Plantation":            ("green_belt",         "topo"),
    # Paved / open areas
    "Paved Tiles":                ("paved_area",         "topo"),
    "Parking":                    ("parking",            "topo"),
    "Plateform":                  ("paved_area",         "topo"),
    # Structures / misc
    "Stair":                      ("stair",              "topo"),
    "Chabutra":                   ("structure",          "topo"),
    "Climing Tower":              ("structure",          "topo"),
    "Flag Pole":                  ("structure",          "topo"),
    "Statue":                     ("structure",          "topo"),
    "Pier":                       ("structure",          "topo"),
    "Porch":                      ("structure",          "topo"),
    "Basket ball Pole":           ("structure",          "topo"),
    "Signal Pole":                ("structure",          "topo"),
    "Speaker Pole":               ("structure",          "topo"),
    "Culvert_Brdige":             ("structure",          "topo"),
    "Chimny":                     ("structure",          "topo"),
    "PILLAR":                     ("structure",          "topo"),
    "High Transmission Tower HT": ("watch_tower",        "topo"),
    # Water bodies
    "Lake-Pond":                  ("water_body",         "topo"),
    "Streams Nala":               ("water_body",         "topo"),
    "Open Drain":                 ("open_drain",         "topo"),
    # Utilities — above ground
    "Electric Pole":              ("electric_pole",      "topo"),
    "Telephone Pole":             ("electric_pole",      "topo"),
    "Lamp Pole":                  ("lamp_post",          "topo"),
    "High Mask":                  ("lamp_post",          "topo"),
    "Electric Mask":              ("lamp_post",          "topo"),
    "Main Hole":                  ("manhole",            "topo"),
    "Chambers (DCH_CHM_WCHM)":   ("manhole",            "topo"),
    "Drain Hole":                 ("manhole",            "topo"),
    "CCTV":                       ("cctv_camera",        "topo"),
    "Water Tank":                 ("water_tank",         "topo"),
    "Seftic Tank_Tank":           ("water_tank",         "topo"),
    "Hand Pump":                  ("water_point",        "topo"),
    "Bore Well":                  ("water_point",        "topo"),
    "Well":                       ("water_point",        "topo"),
    "Generator":                  ("generator",          "topo"),
    "Electric J Box":             ("electric_box",       "topo"),
    "Junction-BOX":               ("electric_box",       "topo"),
    "Earth Pit":                  ("electric_box",       "topo"),
    "Wifi":                       ("electric_box",       "topo"),
    "Fire Box":                   ("fire_safety",        "topo"),
    "Fire Point":                 ("fire_safety",        "topo"),
    "BM_Pillar":                  ("bm_pillar",          "topo"),
    "Watch Tower":                ("watch_tower",        "topo"),
    "Sign Board":                 ("sign",               "topo"),
    "Kilometer Stone":            ("sign",               "topo"),
    "Chairs":                     ("furniture",          "topo"),
    "Sitting Bench":              ("furniture",          "topo"),
    "Mobile Tower":               ("mobile_tower",       "topo"),
    "Petrol Pump":                ("petrol_pump",        "topo"),
    "Power_Sub_Station":          ("substation",         "topo"),
    "Fountion":                   ("fountain",           "topo"),
    # Trees
    "Tree-0 Bellow 0.30CM":       ("tree",               "topo"),
    "Tree-1 0.30CM TO 0.60CM":    ("tree",               "topo"),
    "Tree-2 0.60CM TO 0.90CM":    ("tree",               "topo"),
    "Tree-3 0.90CM. TO 1.80CM":   ("tree",               "topo"),
    "Tree-4 1.80CM TO ABOVE":     ("tree",               "topo"),
    "Tree":                       ("tree",               "topo"),
    "BBumboo Tree":               ("tree",               "topo"),
    # Underground
    "Water Pipe":                 ("water_pipe",         "underground"),
    "Water Pipe Line":            ("water_pipe",         "underground"),
    "IOCL Pipe Line":             ("water_pipe",         "underground"),
    "Covered Drain":              ("drainage",           "underground"),
    "UG_33KV Electric Line":      ("electrical_conduit", "underground"),
    "UG Cable Line":              ("electrical_conduit", "underground"),
    "Electric Line":              ("electrical_conduit", "underground"),
    "UG Telephone Line":          ("telecom_cable",      "underground"),
    "OPTICAL FIBER CABLE":        ("telecom_cable",      "underground"),
    "ECL-OFC":                    ("telecom_cable",      "underground"),
    "BSNL":                       ("telecom_cable",      "underground"),
    "IGL Gas":                    ("gas_pipe",           "underground"),
    "Gas Pillar":                 ("gas_pipe",           "underground"),
    "High Transmission HT Line":  ("ht_line",            "underground"),
}

SKIP_LAYERS = {
    "0", "1", "3", "Defpoints", "NORTH",
    "Text", "Dim",
    "Legend", "Ex_Contour Labels",
    "Ex_Major Contours", "Ex_Major Contours1",
    "Ex_Minor Contours", "Ex_Minor Contours1",
    "Grid Levels@5", "DGPS_Details",
    "Traverse Point", "TRAVERS_POINT", "TRAVERS POINT",
    "GPS PILLAR", "BM_Pillar Details",
    "Final Control Points",
    "Outer Area",
    "Hutments",
    "Surveyed Area", "Utilites Details", "Tree Details",
    "UC Work", "SPK P",
    # New in -26 DXF
    "Road Centre", "Electric Line",
}

# Rough pre-filter to skip clearly out-of-range UTM points before Shapely check
SITE_X_MIN, SITE_X_MAX = 725800, 726500
SITE_Y_MIN, SITE_Y_MAX = 3175350, 3175900

def in_rough_bounds(x, y):
    return SITE_X_MIN < x < SITE_X_MAX and SITE_Y_MIN < y < SITE_Y_MAX

# ── Step 1: build site boundary polygon from Compound Wall ────────────────
doc = ezdxf.readfile(DXF_PATH)
msp = doc.modelspace()

wall_polygons = []
for e in msp:
    if e.dxf.layer != "Compound Wall" or e.dxftype() != "LWPOLYLINE":
        continue
    pts = [(p[0], p[1]) for p in e.get_points() if in_rough_bounds(p[0], p[1])]
    if len(pts) >= 3:
        try:
            poly = Polygon(pts)
            if poly.is_valid and poly.area > 100:   # ignore tiny slivers < 100 m²
                wall_polygons.append(poly)
        except Exception:
            pass

# Two boundaries: buffered for geometry features (catches edges), tight for text labels
site_boundary_utm   = unary_union(wall_polygons).buffer(30)
site_boundary_tight = unary_union(wall_polygons).buffer(2)   # labels must be inside the wall
print(f"Site boundary: {len(wall_polygons)} wall polygons merged, area = {site_boundary_utm.area/10000:.2f} ha")

def representative_point_utm(geom_json):
    """Return a UTM (x, y) point that represents the feature for containment testing."""
    gtype = geom_json["type"]
    coords = geom_json["coordinates"]
    if gtype == "Point":
        return coords[0], coords[1]
    if gtype == "LineString":
        mid = coords[len(coords)//2]
        return mid[0], mid[1]
    if gtype == "Polygon":
        mid = coords[0][len(coords[0])//2]
        return mid[0], mid[1]
    return None

def lnglat_to_utm(lon, lat):
    """Inverse transform for containment check."""
    from pyproj import Transformer as T
    inv = T.from_crs("EPSG:4326", "EPSG:32643", always_xy=True)
    return inv.transform(lon, lat)

def within_site(geom_json):
    rp = representative_point_utm(geom_json)
    if rp is None:
        return False
    utm_x, utm_y = lnglat_to_utm(rp[0], rp[1])
    return site_boundary_utm.contains(Point(utm_x, utm_y))

# ── Step 2: extract all features ─────────────────────────────────────────
def polyline_to_lnglat(e):
    pts = []
    for p in e.get_points():
        if in_rough_bounds(p[0], p[1]):
            pts.append(utm_to_lnglat(p[0], p[1]))
    return pts

topo_features        = []
underground_features = []
counters             = {}
unknown_layers       = {}

def add_feature(layer_name, geom):
    if not within_site(geom):
        return
    asset_type, portal_layer = LAYER_MAP[layer_name]
    counters[asset_type] = counters.get(asset_type, 0) + 1
    idx = counters[asset_type]
    props = {
        "asset_type": asset_type,
        "label":      f"{asset_type.replace('_',' ').title()} {idx:03d}",
        "dxf_layer":  layer_name,
        "complex":    "DDA Poorvi Delhi Khel Parisar",
    }
    feat = {"type": "Feature", "geometry": geom, "properties": props}
    if portal_layer == "underground":
        underground_features.append(feat)
    else:
        topo_features.append(feat)

# Pre-scan: which layers have HATCH entities?
# For those layers, HATCH is the canonical polygon source — LWPOLYLINE/POLYLINE are just outlines.
hatch_layers = set()
for _e in msp:
    if _e.dxftype() == "HATCH" and _e.dxf.layer in LAYER_MAP:
        hatch_layers.add(_e.dxf.layer)
print(f"Layers with HATCH (polygon fill): {sorted(hatch_layers)}")

for entity in msp:
    layer = entity.dxf.layer
    if layer in SKIP_LAYERS:
        continue
    if layer not in LAYER_MAP:
        unknown_layers[layer] = unknown_layers.get(layer, 0) + 1
        continue
    etype = entity.dxftype()

    if etype == "HATCH":
        # Extract the outer boundary path as a polygon.
        # BoundaryPathType: 1 = PolylinePath, 2 = EdgePath (line edges)
        try:
            for bpath in entity.paths:
                coords = []
                if bpath.type.value == 1:          # PolylinePath
                    for v in bpath.vertices:
                        x, y = v[0], v[1]
                        if in_rough_bounds(x, y):
                            coords.append(utm_to_lnglat(x, y))
                elif bpath.type.value == 2:         # EdgePath — collect LINE edge start points
                    for edge in bpath.edges:
                        if edge.type.value != 1:    # skip non-LINE edges
                            continue
                        x, y = edge.start[0], edge.start[1]
                        if in_rough_bounds(x, y):
                            coords.append(utm_to_lnglat(x, y))
                if len(coords) >= 3:
                    if coords[0] != coords[-1]:
                        coords.append(coords[0])
                    add_feature(layer, {"type": "Polygon", "coordinates": [coords]})
                    break  # outer boundary only
        except Exception:
            pass

    elif etype == "LWPOLYLINE":
        # Skip outline polylines on layers that use HATCH for polygon data
        if layer in hatch_layers:
            continue
        coords = polyline_to_lnglat(entity)
        if len(coords) < 2:
            continue
        if entity.is_closed and len(coords) >= 3:
            if coords[0] != coords[-1]:
                coords.append(coords[0])
            geom = {"type": "Polygon", "coordinates": [coords]}
        else:
            geom = {"type": "LineString", "coordinates": coords}
        add_feature(layer, geom)

    elif etype == "POLYLINE":
        if layer in hatch_layers:
            continue
        try:
            pts = [utm_to_lnglat(v.dxf.location.x, v.dxf.location.y)
                   for v in entity.vertices
                   if in_rough_bounds(v.dxf.location.x, v.dxf.location.y)]
            if len(pts) < 2:
                continue
            if entity.is_closed and len(pts) >= 3:
                if pts[0] != pts[-1]:
                    pts.append(pts[0])
                geom = {"type": "Polygon", "coordinates": [pts]}
            else:
                geom = {"type": "LineString", "coordinates": pts}
            add_feature(layer, geom)
        except Exception:
            pass

    elif etype == "LINE":
        try:
            s, e2 = entity.dxf.start, entity.dxf.end
            if in_rough_bounds(s.x, s.y) and in_rough_bounds(e2.x, e2.y):
                geom = {"type": "LineString",
                        "coordinates": [utm_to_lnglat(s.x, s.y), utm_to_lnglat(e2.x, e2.y)]}
                add_feature(layer, geom)
        except Exception:
            pass

    elif etype in ("INSERT", "CIRCLE"):
        try:
            pt = entity.dxf.insert if etype == "INSERT" else entity.dxf.center
            if in_rough_bounds(pt.x, pt.y):
                geom = {"type": "Point", "coordinates": utm_to_lnglat(pt.x, pt.y)}
                add_feature(layer, geom)
        except Exception:
            pass

# ── Step 3: extract TEXT label entities ──────────────────────────────────
LABEL_SKIP_TEXTS = {
    '* all dimension are in meter.',
    'the contours and ground levels are with respect to soi cors station(nrtk)',
    'the contours interval is 0.25m',
    'dda poorvi delhi khel parisar',
    'scale 1:1000', 'scale', 'draft',
    'description', 'legend', 'symbol',
}

label_features = []
for entity in msp:
    if entity.dxftype() not in ('TEXT', 'MTEXT'):
        continue
    if entity.dxf.layer not in ('Text',):
        continue
    try:
        pt = entity.dxf.insert
        if not in_rough_bounds(pt.x, pt.y):
            continue
        if not site_boundary_tight.contains(Point(pt.x, pt.y)):
            continue
        raw = entity.dxf.text if entity.dxftype() == 'TEXT' else entity.text
        txt = raw.replace('\\P', '\n').replace('\P', '\n').split('\n')[0]
        txt = txt.strip()
        if not txt or len(txt) < 3:
            continue
        if txt.lower() in LABEL_SKIP_TEXTS:
            continue
        if txt.replace('.', '').replace('-', '').replace(' ', '').isdigit():
            continue
        lon, lat = transformer.transform(pt.x, pt.y)
        label_features.append({
            "type": "Feature",
            "geometry": {"type": "Point", "coordinates": [round(lon,7), round(lat,7)]},
            "properties": {"text": txt},
        })
    except Exception:
        pass

print(f"\nLabel text entities:     {len(label_features)}")

# ── Step 4: write output ──────────────────────────────────────────────────
os.makedirs(OUT_DIR, exist_ok=True)

with open(f"{OUT_DIR}/dda_topo.json", "w") as f:
    json.dump({"type": "FeatureCollection", "features": topo_features}, f)

with open(f"{OUT_DIR}/dda_underground.json", "w") as f:
    json.dump({"type": "FeatureCollection", "features": underground_features}, f)

with open(f"{OUT_DIR}/dda_labels.json", "w") as f:
    json.dump({"type": "FeatureCollection", "features": label_features}, f)

print(f"\nTopographical features:  {len(topo_features)}")
print(f"Underground features:    {len(underground_features)}")
print(f"Total:                   {len(topo_features)+len(underground_features)}")
print("\nAsset type breakdown:")
for k, v in sorted(counters.items(), key=lambda x: -x[1]):
    print(f"  {k:<28} {v}")

if unknown_layers:
    print("\nUnmapped layers (skipped):")
    for k, v in sorted(unknown_layers.items(), key=lambda x: -x[1]):
        print(f"  {v:5d}  {k}")
