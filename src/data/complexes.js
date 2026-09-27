import ddaTopo       from './dda_topo.json';
import ddaUnderground from './dda_underground.json';
import ddaLabels      from './dda_labels.json';
import ddaIndoor      from './dda_indoor.json';
import ddaAssets      from './dda_assets.json';

export const COMPLEXES = [
  {
    id: 'dda',
    name: 'DDA Poorvi Delhi Khel Parisar',
    shortName: 'Poorvi Delhi',
    location: 'East Delhi, Near Yamuna',
    area: '~5.5 acres',
    center: [77.314900, 28.688221],
    zoom: 17,
    pitch: 52,
    bearing: 0,
  },
];

export const ALL_VIEW = { center: [77.314900, 28.688221], zoom: 15.5, pitch: 0, bearing: 0 };

export const TOPO_DATA       = { dda: ddaTopo };
export const UNDERGROUND_DATA = { dda: ddaUnderground };
export const LABELS_DATA      = { dda: ddaLabels };
export const INDOOR_DATA      = { dda: ddaIndoor };
export const ASSETS_DATA      = { dda: ddaAssets };

export function getMapData(complexId) {
  const id = (complexId === 'all') ? 'dda' : complexId;
  return {
    topo:        TOPO_DATA[id],
    underground: UNDERGROUND_DATA[id],
    labels:      LABELS_DATA[id],
    indoor:      INDOOR_DATA[id],
  };
}

export function getIndoorDataForBuilding(complexId, buildingName) {
  const id   = (complexId === 'all') ? 'dda' : complexId;
  const data = INDOOR_DATA[id];
  if (!data || !buildingName) return data;

  // Compute bbox from rooms that belong to this building
  const rooms = data.features.filter(f =>
    f.properties.feature_type === 'room' && f.properties.building === buildingName
  );
  if (rooms.length === 0) return data;

  let minLon = Infinity, minLat = Infinity, maxLon = -Infinity, maxLat = -Infinity;
  rooms.forEach(f => {
    (f.geometry.coordinates[0] ?? []).forEach(([lon, lat]) => {
      if (lon < minLon) minLon = lon;
      if (lat < minLat) minLat = lat;
      if (lon > maxLon) maxLon = lon;
      if (lat > maxLat) maxLat = lat;
    });
  });

  // 20% padding so walls/doors around the rooms are included
  const pLon = (maxLon - minLon) * 0.20 || 0.0002;
  const pLat = (maxLat - minLat) * 0.20 || 0.0001;
  const [w, s, e, n] = [minLon - pLon, minLat - pLat, maxLon + pLon, maxLat + pLat];

  function coordIn([lon, lat]) {
    return lon >= w && lon <= e && lat >= s && lat <= n;
  }
  function featureIn(f) {
    const g = f.geometry;
    if (g.type === 'Point')      return coordIn(g.coordinates);
    if (g.type === 'LineString') return g.coordinates.some(coordIn);
    if (g.type === 'Polygon')    return g.coordinates[0].some(coordIn);
    return false;
  }

  return { type: 'FeatureCollection', features: data.features.filter(featureIn) };
}

export function getIndoorBuildings(complexId) {
  const id = (complexId === 'all') ? 'dda' : complexId;
  const data = INDOOR_DATA[id];
  if (!data) return [];
  const rooms = data.features.filter(f => f.properties.feature_type === 'room');
  const buildingMap = {};

  rooms.forEach(f => {
    const b = f.properties.building || 'Unknown';
    if (!buildingMap[b]) buildingMap[b] = { name: b, rooms: 0, area_sqm: 0, bbox: [Infinity, Infinity, -Infinity, -Infinity] };
    buildingMap[b].rooms    += 1;
    buildingMap[b].area_sqm += f.properties.area_sqm || 0;

    // Expand bounding box from room polygon coordinates
    const coords = f.geometry.type === 'Polygon' ? f.geometry.coordinates[0] : [];
    coords.forEach(([lon, lat]) => {
      const bb = buildingMap[b].bbox;
      if (lon < bb[0]) bb[0] = lon;
      if (lat < bb[1]) bb[1] = lat;
      if (lon > bb[2]) bb[2] = lon;
      if (lat > bb[3]) bb[3] = lat;
    });
  });

  return Object.values(buildingMap)
    .sort((a, b) => b.area_sqm - a.area_sqm)
    .map(b => {
      // Add 20% padding around each building's bbox
      const [w, s, e, n] = b.bbox;
      const padLon = (e - w) * 0.25 || 0.0002;
      const padLat = (n - s) * 0.25 || 0.0001;
      return { ...b, bbox: [w - padLon, s - padLat, e + padLon, n + padLat] };
    });
}

export const ASSET_TYPES = [
  { key: 'fans',              label: 'Fans',                 icon: '🌀' },
  { key: 'ac',                label: 'Air Conditioners',     icon: '❄️' },
  { key: 'coolers',           label: 'Desert Coolers',       icon: '💨' },
  { key: 'lights',            label: 'Lights',               icon: '💡' },
  { key: 'fire_extinguishers',label: 'Fire Extinguishers',   icon: '🧯' },
  { key: 'cctv',              label: 'CCTV (Indoor)',        icon: '📷' },
  { key: 'water_coolers',     label: 'Water Coolers',        icon: '🚰' },
  { key: 'projectors',        label: 'Projectors / TVs',     icon: '📺' },
];

// Returns { fans: N, ac: N, ... } summed across all buildings for a complex (or all complexes)
export function getAssetTotals(complexId) {
  const ids = complexId === 'all' ? Object.keys(ASSETS_DATA) : [complexId];
  const totals = {};
  ASSET_TYPES.forEach(({ key }) => { totals[key] = 0; });
  ids.forEach(id => {
    const data = ASSETS_DATA[id];
    if (!data) return;
    Object.values(data.buildings).forEach(bldg => {
      ASSET_TYPES.forEach(({ key }) => { totals[key] += bldg[key] ?? 0; });
    });
  });
  return totals;
}

export function getInventory(complexId) {
  const ids = complexId === 'all' ? ['dda'] : [complexId];
  const counts = {};

  ids.forEach(id => {
    const all = [
      ...(TOPO_DATA[id]?.features ?? []),
      ...(UNDERGROUND_DATA[id]?.features ?? []),
    ];
    all.forEach(f => {
      const t = f.properties.asset_type;
      counts[t] = (counts[t] ?? 0) + 1;
    });
  });

  return counts;
}

// Returns { dxf_layer: count } for topo features only (used by sidebar).
// Priority: Polygons (distinct enclosed areas) → Points → LineStrings with ≥4 coords
// (short 2-3 point lines are internal markings like center lines or net marks, not objects)
export function getInventoryByLayer(complexId) {
  const ids = complexId === 'all' ? ['dda'] : [complexId];
  const buckets = {}; // { layer: { Polygon, Point, LineString } }
  ids.forEach(id => {
    (TOPO_DATA[id]?.features ?? []).forEach(f => {
      const layer = f.properties.dxf_layer;
      if (!layer) return;
      if (!buckets[layer]) buckets[layer] = { Polygon: 0, Point: 0, LineString: 0 };
      if (f.geometry.type === 'LineString') {
        if (f.geometry.coordinates.length >= 4) buckets[layer].LineString++;
      } else {
        buckets[layer][f.geometry.type]++;
      }
    });
  });
  const counts = {};
  Object.entries(buckets).forEach(([layer, b]) => {
    counts[layer] = b.Polygon || b.Point || b.LineString;
  });
  return counts;
}
