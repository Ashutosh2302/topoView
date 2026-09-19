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

DXF_PATH = "/Users/ashutoshbansal/Desktop/survey/DDA Poorvi Delhi Khel Parisar.dxf"
OUT_DIR  = "/Users/ashutoshbansal/Desktop/survey/src/data"

transformer = Transformer.from_crs("EPSG:32643", "EPSG:4326", always_xy=True)

def utm_to_lnglat(x, y):
    lon, lat = transformer.transform(x, y)
    return [round(lon, 7), round(lat, 7)]

# ── Layer map ──────────────────────────────────────────────────────────────
LAYER_MAP = {
    "COMPOUND_WALL":            ("compound_wall",      "topo"),
    "Building resi":            ("building",           "topo"),
    "Building Commercial":      ("building",           "topo"),
    "Building UC":              ("building",           "topo"),
    "Semi Pakka Building":      ("building",           "topo"),
    "Pump House":               ("building",           "topo"),
    "Shed":                     ("building",           "topo"),
    "Toilet":                   ("building",           "topo"),
    "Temple":                   ("building",           "topo"),
    "Police Station":           ("building",           "topo"),
    "Tekando Room":             ("building",           "topo"),
    "Existing Road":            ("road",               "topo"),
    "PCC Road":                 ("road",               "topo"),
    "Unmetalled Road":          ("road",               "topo"),
    "Cart Tracks":              ("road",               "topo"),
    "Road centre":              ("road",               "topo"),
    "Divider":                  ("road",               "topo"),
    "Footpath":                 ("footpath",           "topo"),
    "FENCE":                    ("fence",              "topo"),
    "Wall":                     ("fence",              "topo"),
    "Retaining Wall":           ("fence",              "topo"),
    "GATE":                     ("gate",               "topo"),
    "Tennis":                   ("tennis_court",       "topo"),
    "Badminton court":          ("badminton_court",    "topo"),
    "Cricket Ground":           ("cricket_ground",     "topo"),
    "Volleyball groud":         ("volleyball_court",   "topo"),
    "voliball court":           ("volleyball_court",   "topo"),
    "Sketing Area":             ("skating_area",       "topo"),
    "Basket Ball ":             ("basketball_court",   "topo"),
    "Kabaddi Khel":             ("sports_court",       "topo"),
    "Sports Game":              ("sports_court",       "topo"),
    "Play ground":              ("playground",         "topo"),
    "Gym Area":                 ("gym",                "topo"),
    "Yoga Area":                ("yoga_area",          "topo"),
    "Swimming Poll":            ("swimming_pool",      "topo"),
    "Green_Belt":               ("green_belt",         "topo"),
    "Nursery":                  ("green_belt",         "topo"),
    "Park-Garden":              ("park",               "topo"),
    "Tree Plantation":          ("green_belt",         "topo"),
    "Paved Tiles":              ("paved_area",         "topo"),
    "Parking":                  ("parking",            "topo"),
    "Stair":                    ("stair",              "topo"),
    "Ramp":                     ("ramp",               "topo"),
    "Lake-Pond":                ("water_body",         "topo"),
    "Streams Nala":             ("water_body",         "topo"),
    "Open Drain":               ("open_drain",         "topo"),
    "ELECTRIC-POLE":            ("electric_pole",      "topo"),
    "LAMP-POST":                ("lamp_post",          "topo"),
    "Lamp Pole":                ("lamp_post",          "topo"),
    "HIGH MASK":                ("lamp_post",          "topo"),
    "MANHOLE":                  ("manhole",            "topo"),
    "MAIN HOLE":                ("manhole",            "topo"),
    "Cctv":                     ("cctv_camera",        "topo"),
    "DELHI POLICE CAMERA POLE": ("cctv_camera",        "topo"),
    "Transfprmer":              ("transformer",        "topo"),
    "Tank":                     ("water_tank",         "topo"),
    "WATER TANK":               ("water_tank",         "topo"),
    "HAND PUMP":                ("water_point",        "topo"),
    "Bore Well":                ("water_point",        "topo"),
    "Genarator":                ("generator",          "topo"),
    "ELECTRIC BOX":             ("electric_box",       "topo"),
    "ELECTRIC J BOX":           ("electric_box",       "topo"),
    "FIRE BOX":                 ("fire_safety",        "topo"),
    "FIRE POINT":               ("fire_safety",        "topo"),
    "BM_Pillar":                ("bm_pillar",          "topo"),
    "Watch Tower":              ("watch_tower",        "topo"),
    "W TOWER":                  ("watch_tower",        "topo"),
    "Chabutra":                 ("structure",          "topo"),
    "Climing Tower":            ("structure",          "topo"),
    "FLAG POLE":                ("structure",          "topo"),
    "Statue":                   ("structure",          "topo"),
    "Sign board":               ("sign",               "topo"),
    "KILOMETER STONE":          ("sign",               "topo"),
    "Chair":                    ("furniture",          "topo"),
    "Sitting Bench":            ("furniture",          "topo"),
    "MOBILE TOWER":             ("mobile_tower",       "topo"),
    "MOB ILE TOWER":            ("mobile_tower",       "topo"),
    "Petrol Pump":              ("petrol_pump",        "topo"),
    "Bus Stop":                 ("bus_stop",           "topo"),
    "Power_Sub_Station":        ("substation",         "topo"),
    "Fountion":                 ("fountain",           "topo"),
    "TREE-0 BELOW 0.30CM":      ("tree",               "topo"),
    "TREE-1 0.30CM TO 0.60CM":  ("tree",               "topo"),
    "TREE-2 0.60CM TO 0.90CM":  ("tree",               "topo"),
    "TREE-3 0.90CM. TO 1.80CM": ("tree",               "topo"),
    "TREE-4 1.80CM TO ABOVE":   ("tree",               "topo"),
    "Tree":                     ("tree",               "topo"),
    "BAMBOO TREE":              ("tree",               "topo"),
    # Underground
    "WATER PIPE":               ("water_pipe",         "underground"),
    "Water Pipe Line":          ("water_pipe",         "underground"),
    "Water Line":               ("water_pipe",         "underground"),
    "Covered Drain":            ("drainage",           "underground"),
    "UG_33KV Electric Line":    ("electrical_conduit", "underground"),
    "UG Cable Line":            ("electrical_conduit", "underground"),
    "UG TELEPHONE LINE":        ("telecom_cable",      "underground"),
    "OPTICAL FIBER CABLE":      ("telecom_cable",      "underground"),
    "EL-OFC":                   ("telecom_cable",      "underground"),
    "IGL":                      ("gas_pipe",           "underground"),
    "Gas Pillar":               ("gas_pipe",           "underground"),
    "HT LINE":                  ("ht_line",            "underground"),
    "High Transmission HT Line":("ht_line",            "underground"),
    "Electric Line":            ("electrical_conduit", "underground"),
    "BHARAT SANCHAR NIGAM LIMITED":("telecom_cable",   "underground"),
}

SKIP_LAYERS = {
    "0", "Defpoints", "LEGEND", "NORTH", "Text", "Ex_Contour Labels",
    "Ex_Major Contours", "Ex_Major Contours1", "Ex_Minor Contours",
    "Ex_Minor Contours1", "Grid Levels@5", "DGPS_Details",
    "TRAVERS_POINT", "TRAVERS POINT", "GPS PILLAR", "BM_Pillar Details",
    "SPK P", "UC Work", "Hutments",
}

# Rough pre-filter to skip clearly out-of-range UTM points before Shapely check
SITE_X_MIN, SITE_X_MAX = 725800, 726500
SITE_Y_MIN, SITE_Y_MAX = 3175350, 3175900

def in_rough_bounds(x, y):
    return SITE_X_MIN < x < SITE_X_MAX and SITE_Y_MIN < y < SITE_Y_MAX

# ── Step 1: build site boundary polygon from COMPOUND_WALL ────────────────
doc = ezdxf.readfile(DXF_PATH)
msp = doc.modelspace()

wall_polygons = []
for e in msp:
    if e.dxf.layer != "COMPOUND_WALL" or e.dxftype() != "LWPOLYLINE":
        continue
    pts = [(p[0], p[1]) for p in e.get_points() if in_rough_bounds(p[0], p[1])]
    if len(pts) >= 3:
        try:
            poly = Polygon(pts)
            if poly.is_valid and poly.area > 100:   # ignore tiny slivers < 100 m²
                wall_polygons.append(poly)
        except Exception:
            pass

# Merge all compound wall polygons, add 30 m buffer to catch edge features
site_boundary_utm = unary_union(wall_polygons).buffer(30)
print(f"Site boundary: {len(wall_polygons)} wall polygons merged, area = {site_boundary_utm.area/10000:.2f} ha")

def representative_point_utm(geom_json):
    """Return a UTM (x, y) point that represents the feature for containment testing."""
    gtype = geom_json["type"]
    coords = geom_json["coordinates"]
    if gtype == "Point":
        return coords[0], coords[1]   # already in lnglat — need to invert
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
    # geom_json coords are already in WGS84 lon/lat — convert back to UTM to check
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

for entity in msp:
    layer = entity.dxf.layer
    if layer in SKIP_LAYERS or layer not in LAYER_MAP:
        continue
    etype = entity.dxftype()

    if etype == "LWPOLYLINE":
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
# These are the feature name labels drawn directly on the survey (the Text layer)
LABEL_SKIP_TEXTS = {
    # Dimension / note lines from the drawing header
    '* all dimension are in meter.',
    'the contours and ground levels are with respect to soi cors station(nrtk)',
    'the contours interval is 0.25m',
    'dda poorvi delhi khel parisar',
    'scale 1:1000', 'scale', 'draft',
    # Legend headers
    'description', 'legend', 'symbol',
}

label_features = []
for entity in msp:
    if entity.dxftype() not in ('TEXT', 'MTEXT'):
        continue
    if entity.dxf.layer not in ('Text',):   # only the feature label layer
        continue
    try:
        pt = entity.dxf.insert
        if not in_rough_bounds(pt.x, pt.y):
            continue
        if not site_boundary_utm.contains(Point(pt.x, pt.y)):
            continue
        raw = entity.dxf.text if entity.dxftype() == 'TEXT' else entity.text
        # Clean up MTEXT escape sequences, take first line
        txt = raw.replace('\\P', '\n').replace('\P', '\n').split('\n')[0]
        txt = txt.strip()
        if not txt or len(txt) < 3:
            continue
        if txt.lower() in LABEL_SKIP_TEXTS:
            continue
        # Skip purely numeric strings (grid elevations, dimensions)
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
