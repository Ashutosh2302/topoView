"""
Utility DXF → GeoJSON converter for DDA Poorvi Delhi Khel Parisar.
Converts UTM Zone 43N (EPSG:32643) → WGS84 (EPSG:4326).
Outputs dda_underground.json used by the underground overlay in MapView.
"""

import json
import ezdxf
from pyproj import Transformer

DXF_PATH = "/Users/ashutoshbansal/Desktop/survey/Poorvi Delhi Khel Parisar Utility Drawing-27.09.2026.dxf"
OUT_PATH  = "/Users/ashutoshbansal/Desktop/survey/src/data/dda_underground.json"

transformer = Transformer.from_crs("EPSG:32643", "EPSG:4326", always_xy=True)

def to_wgs84(x, y):
    lon, lat = transformer.transform(x, y)
    return [round(lon, 7), round(lat, 7)]

# DXF layer → asset_type used by MapView layer filters
LAYER_MAP = {
    'UTILITIES WATER':      'water_pipe',
    'Utility Sewer Line':   'drainage',
    'DRAIN':                'drainage',
    'UTILITIES ELECTRICAL': 'electrical_conduit',
    'UTILITIES   UC LINE':  'electrical_conduit',
    'Metalic Cable':        'telecom_cable',
}

doc = ezdxf.readfile(DXF_PATH)
msp = doc.modelspace()

features = []
counters = {}

for e in msp:
    if e.dxftype() != 'LWPOLYLINE':
        continue
    layer = e.dxf.layer
    asset_type = LAYER_MAP.get(layer)
    if not asset_type:
        continue

    pts = [to_wgs84(p[0], p[1]) for p in e.get_points()]
    if len(pts) < 2:
        continue

    if e.is_closed and len(pts) >= 3 and pts[0] != pts[-1]:
        pts.append(pts[0])
        geom = {"type": "Polygon", "coordinates": [pts]}
    else:
        geom = {"type": "LineString", "coordinates": pts}

    counters[asset_type] = counters.get(asset_type, 0) + 1
    idx = counters[asset_type]

    features.append({
        "type": "Feature",
        "geometry": geom,
        "properties": {
            "asset_type": asset_type,
            "dxf_layer":  layer,
            "label":      f"{layer} {idx:03d}",
            "complex":    "DDA Poorvi Delhi Khel Parisar",
        },
    })

with open(OUT_PATH, 'w') as f:
    json.dump({"type": "FeatureCollection", "features": features}, f)

print(f"Wrote {len(features)} features → {OUT_PATH}")
for k, v in sorted(counters.items()):
    print(f"  {k:<25} {v}")
