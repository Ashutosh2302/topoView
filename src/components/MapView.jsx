import { useEffect, useRef, useState } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

/* ── Layer group membership for visibility toggles ────────────── */
const TOPO_LAYER_IDS = [
  'boundary', 'buildings-fill', 'buildings-stroke',
  'sports-fill', 'sports-stroke',
  'green-fill', 'water-fill',
  'paved-fill',
  'roads', 'footpaths', 'fences',
  'trees', 'gates', 'manholes', 'poles', 'lamps',
  'cctv', 'water-pts', 'elec-boxes', 'furniture',
];
const UNDERGROUND_LAYER_IDS = [
  'ug-water', 'ug-drain', 'ug-elec', 'ug-telecom', 'ug-gas',
];
const LABEL_LAYER_IDS = [
  'lbl-buildings', 'lbl-sports', 'lbl-green', 'lbl-water',
  'lbl-gates', 'lbl-manholes', 'lbl-water-pts', 'lbl-watch',
  'lbl-underground', 'lbl-dxf-text',
];

/* ── Typo corrections for DXF layer names (surveyor errors only) ── */
const TYPO_CORRECTIONS = {
  // Old DXF spellings
  'Fountion':                  'Fountain',
  'Swimming Poll':             'Swimming Pool',
  'voliball court':            'Volleyball Court',
  'Sketing Area':              'Skating Area',
  'Basket Ball ':              'Basketball',
  'Cctv':                      'CCTV',
  'COMPOUND_WALL':             'Compound Wall',
  'Green_Belt':                'Green Belt',
  'LAMP-POST':                 'Lamp Post',
  'ELECTRIC-POLE':             'Electric Pole',
  'ELECTRIC BOX':              'Electric Box',
  'ELECTRIC J BOX':            'Electric Junction Box',
  'FLAG POLE':                 'Flag Pole',
  'MAIN HOLE':                 'Manhole',
  'WATER TANK':                'Water Tank',
  'GATE':                      'Gate',
  'FENCE':                     'Fence',
  // New DXF layer name fixes
  'Chambers (DCH_CHM_WCHM)':  'Chamber',
  'Drain Hole':                'Drain Hole',
  'Main Hole':                 'Manhole',
  'Seftic Tank_Tank':          'Septic Tank',
  'Basket Ball  Playground':   'Basketball Court',
  'Volleyball Play Groud':     'Volleyball Court',
  'Kabaddi Khel Ground':       'Kabaddi Court',
  'Foofball Ground':           'Football Ground',
  'Building Residency':        'Residential Building',
  'Building _Glass':           'Glass Building',
  'Existing Matellaed Road':   'Metalled Road',
  'Fence Wire':                'Fence',
  'Draft Wall':                'Wall',
  'BBumboo Tree':              'Bamboo Tree',
  'Tree-0 Bellow 0.30CM':     'Tree (< 30cm)',
  'Tree-1 0.30CM TO 0.60CM':  'Tree (30–60cm)',
  'Tree-2 0.60CM TO 0.90CM':  'Tree (60–90cm)',
  'Tree-3 0.90CM. TO 1.80CM': 'Tree (90cm–1.8m)',
  'Tree-4 1.80CM TO ABOVE':   'Tree (> 1.8m)',
  'High Transmission Tower HT': 'HT Tower',
  'Culvert_Brdige':            'Culvert / Bridge',
  'Underpass Road.':           'Underpass Road',
  'Under Copnstruction Work':  'Under Construction',
  'Temprorary Shop':           'Temporary Shop',
  'Electric J Box':            'Electric Junction Box',
  'IGL Gas':                   'IGL Gas Pipe',
  'ECL-OFC':                   'OFC Cable',
  'BSNL':                      'BSNL Cable',
  'High Transmission HT Line': 'HT Line',
};

function dxfDisplayName(dxfLayer) {
  return TYPO_CORRECTIONS[dxfLayer] || dxfLayer;
}

const SPORTS_TYPES  = ['tennis_court','badminton_court','cricket_ground','volleyball_court','skating_area','basketball_court','sports_court','playground','gym','yoga_area','swimming_pool'];
const GREEN_TYPES   = ['green_belt','park'];
const WATER_TYPES   = ['water_body','open_drain'];
const PAVED_TYPES   = ['paved_area','parking'];
const FENCE_TYPES   = ['fence'];
const ROAD_TYPES    = ['road','ramp'];
const BUILDING_TYPES= ['building','watch_tower','mobile_tower','substation','bus_stop','petrol_pump','fountain','structure'];

// OpenFreeMap Positron — free vector tiles, no API key required
const BASE_STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';

const ASSET_LABELS = [
  { key: 'fans',               label: 'Fans' },
  { key: 'ac',                 label: 'ACs' },
  { key: 'coolers',            label: 'Coolers' },
  { key: 'lights',             label: 'Lights' },
  { key: 'fire_extinguishers', label: 'Fire Extinguishers' },
  { key: 'cctv',               label: 'CCTV' },
  { key: 'water_coolers',      label: 'Water Coolers' },
  { key: 'projectors',         label: 'Projectors / TVs' },
];

function buildPopup(props, assets) {
  const name = dxfDisplayName(props.dxf_layer || props.asset_type);

  const assetRows = assets
    ? ASSET_LABELS
        .filter(({ key }) => (assets[key] ?? 0) > 0)
        .map(({ key, label }) =>
          `<div class="popup-row"><span>${label}</span><span>${assets[key]}</span></div>`)
        .join('')
    : '';

  const assetSection = assetRows
    ? `<div class="popup-section-head">Assets</div><div class="popup-body">${assetRows}</div>`
    : '';

  return `
    <div class="asset-popup">
      <div class="popup-header">
        <div class="popup-label">${name}</div>
      </div>
      ${assetSection}
    </div>`;
}

function inFilter(types)  { return ['in', ['get','asset_type'], ['literal', types]]; }
function eqFilter(type)   { return ['==', ['get','asset_type'], type]; }

function CompassRose({ bearing, onResetNorth }) {
  const isRotated = Math.abs(bearing) > 1;
  const tick = (deg) => {
    const inner = deg % 90 === 0 ? 26 : 30;
    const outer = 35;
    const a = (deg - 90) * Math.PI / 180;
    return { x1: 40 + inner*Math.cos(a), y1: 40 + inner*Math.sin(a), x2: 40 + outer*Math.cos(a), y2: 40 + outer*Math.sin(a) };
  };
  return (
    <div style={{ position:'absolute', bottom:48, right:12, zIndex:10, userSelect:'none', display:'flex', flexDirection:'column', alignItems:'center', gap:6 }}>

      {/* Compass SVG */}
      <div
        onClick={isRotated ? onResetNorth : undefined}
        title={isRotated ? 'Click to reset to north' : ''}
        style={{
          cursor: isRotated ? 'pointer' : 'default',
          borderRadius: '50%',
          boxShadow: isRotated ? '0 0 0 2px rgba(239,68,68,0.55), 0 0 10px rgba(239,68,68,0.25)' : 'none',
          transition: 'box-shadow .2s ease',
        }}
      >
        <svg viewBox="0 0 80 80" width="72" height="72" style={{ display:'block' }}>
          {/* Fixed ring */}
          <circle cx="40" cy="40" r="38" fill="rgba(15,23,42,0.85)" stroke="rgba(255,255,255,0.18)" strokeWidth="1.5" />
          {/* Fixed ticks */}
          {[0,45,90,135,180,225,270,315].map(d => {
            const t = tick(d);
            return <line key={d} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2}
              stroke={d%90===0 ? 'rgba(255,255,255,0.55)' : 'rgba(255,255,255,0.22)'}
              strokeWidth={d%90===0 ? 1.5 : 1} />;
          })}
          {/* Fixed cardinal labels */}
          <text x="40" y="14" textAnchor="middle" fontSize="11" fontWeight="800" fill="#f87171"               fontFamily="system-ui,sans-serif">N</text>
          <text x="40" y="70" textAnchor="middle" fontSize="9"  fontWeight="600" fill="rgba(255,255,255,0.45)" fontFamily="system-ui,sans-serif">S</text>
          <text x="70" y="44" textAnchor="middle" fontSize="9"  fontWeight="600" fill="rgba(255,255,255,0.45)" fontFamily="system-ui,sans-serif">E</text>
          <text x="10" y="44" textAnchor="middle" fontSize="9"  fontWeight="600" fill="rgba(255,255,255,0.45)" fontFamily="system-ui,sans-serif">W</text>
          {/* Rotating needle */}
          <g style={{ transform:`rotate(${-bearing}deg)`, transformOrigin:'40px 40px', transition:'transform .12s ease' }}>
            <polygon points="40,10 37,40 43,40" fill="#ef4444" opacity="0.95" />
            <polygon points="40,70 37,40 43,40" fill="rgba(255,255,255,0.4)" />
          </g>
          {/* Fixed center cap */}
          <circle cx="40" cy="40" r="4" fill="#fff" />
          <circle cx="40" cy="40" r="2" fill="#1e293b" />
        </svg>
      </div>

      {/* Reset-to-north pill — only visible when rotated */}
      {isRotated && (
        <button
          onClick={onResetNorth}
          style={{
            background: 'rgba(15,23,42,0.85)',
            border: '1px solid rgba(239,68,68,0.5)',
            color: '#fca5a5',
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: '.06em',
            padding: '3px 8px',
            borderRadius: 20,
            cursor: 'pointer',
            whiteSpace: 'nowrap',
            backdropFilter: 'blur(4px)',
          }}
        >
          ↑ Reset North
        </button>
      )}
    </div>
  );
}

export default function MapView({ topo, underground, labels, hiddenDxfLayers = [], showLabels = true, center, zoom, pitch = 0, bearing = 0, complexId, onBuildingClick, onMapReady, buildingAssets, highlightType = null }) {
  const containerRef        = useRef(null);
  const mapRef              = useRef(null);
  const popupRef            = useRef(null);
  const baseFiltersRef      = useRef({});
  const buildingAssetsRef   = useRef(buildingAssets);
  const onBuildingClickRef  = useRef(onBuildingClick);
  const [mapBearing, setMapBearing] = useState(bearing);

  useEffect(() => { buildingAssetsRef.current  = buildingAssets;   }, [buildingAssets]);
  useEffect(() => { onBuildingClickRef.current = onBuildingClick;  }, [onBuildingClick]);

  useEffect(() => {
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: BASE_STYLE_URL,
      center,
      zoom:    Math.max(zoom - 1.5, 12),
      pitch:   20,
      bearing: 180,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');

    map.on('rotate', () => setMapBearing(map.getBearing()));

    map.on('load', () => {
      const EMPTY_FC = { type: 'FeatureCollection', features: [] };
      map.addSource('topo-src',    { type: 'geojson', data: topo         ?? EMPTY_FC });
      map.addSource('ug-src',      { type: 'geojson', data: underground  ?? EMPTY_FC });
      map.addSource('labels-src',  { type: 'geojson', data: labels       ?? EMPTY_FC });

      /* ── Topo: area fills ──────────────────────────── */
      // Compound wall / boundary
      map.addLayer({ id: 'boundary', type: 'line', source: 'topo-src',
        filter: eqFilter('compound_wall'),
        paint: { 'line-color': '#1e293b', 'line-width': 2.5, 'line-opacity': 0.7 } });

      // Buildings
      map.addLayer({ id: 'buildings-fill', type: 'fill', source: 'topo-src',
        filter: inFilter(BUILDING_TYPES),
        paint: { 'fill-color': '#cbd5e1', 'fill-opacity': 0.75 } });
      map.addLayer({ id: 'buildings-stroke', type: 'line', source: 'topo-src',
        filter: inFilter(BUILDING_TYPES),
        paint: { 'line-color': '#475569', 'line-width': 1.2 } });

      // Sports courts
      map.addLayer({ id: 'sports-fill', type: 'fill', source: 'topo-src',
        filter: inFilter(SPORTS_TYPES),
        paint: { 'fill-color': '#bbf7d0', 'fill-opacity': 0.55 } });
      map.addLayer({ id: 'sports-stroke', type: 'line', source: 'topo-src',
        filter: inFilter(SPORTS_TYPES),
        paint: { 'line-color': '#16a34a', 'line-width': 1.2 } });

      // Green belt / park
      map.addLayer({ id: 'green-fill', type: 'fill', source: 'topo-src',
        filter: inFilter(GREEN_TYPES),
        paint: { 'fill-color': '#86efac', 'fill-opacity': 0.35 } });

      // Water body
      map.addLayer({ id: 'water-fill', type: 'fill', source: 'topo-src',
        filter: inFilter(WATER_TYPES),
        paint: { 'fill-color': '#bae6fd', 'fill-opacity': 0.5 } });

      // Paved area / parking
      map.addLayer({ id: 'paved-fill', type: 'fill', source: 'topo-src',
        filter: inFilter(PAVED_TYPES),
        paint: { 'fill-color': '#e2e8f0', 'fill-opacity': 0.6 } });

      /* ── Topo: lines ──────────────────────────────── */
      map.addLayer({ id: 'roads', type: 'line', source: 'topo-src',
        filter: inFilter(ROAD_TYPES),
        layout: { 'line-cap': 'round' },
        paint: { 'line-color': '#94a3b8', 'line-width': 4 } });

      map.addLayer({ id: 'footpaths', type: 'line', source: 'topo-src',
        filter: eqFilter('footpath'),
        paint: { 'line-color': '#c4a882', 'line-width': 1.5, 'line-dasharray': [4,2] } });

      map.addLayer({ id: 'fences', type: 'line', source: 'topo-src',
        filter: inFilter(FENCE_TYPES),
        paint: { 'line-color': '#78716c', 'line-width': 1.2, 'line-dasharray': [3,2] } });

      /* ── Topo: points ─────────────────────────────── */
      // Trees (small green)
      map.addLayer({ id: 'trees', type: 'circle', source: 'topo-src',
        filter: eqFilter('tree'),
        paint: { 'circle-radius': 3, 'circle-color': '#22c55e', 'circle-opacity': 0.7 } });

      // Gates
      map.addLayer({ id: 'gates', type: 'circle', source: 'topo-src',
        filter: eqFilter('gate'),
        paint: { 'circle-radius': 6, 'circle-color': '#f97316', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });

      // Manholes
      map.addLayer({ id: 'manholes', type: 'circle', source: 'topo-src',
        filter: eqFilter('manhole'),
        paint: { 'circle-radius': 5, 'circle-color': '#6366f1', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });

      // Electric poles
      map.addLayer({ id: 'poles', type: 'circle', source: 'topo-src',
        filter: eqFilter('electric_pole'),
        paint: { 'circle-radius': 5, 'circle-color': '#f59e0b', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });

      // Lamp posts
      map.addLayer({ id: 'lamps', type: 'circle', source: 'topo-src',
        filter: eqFilter('lamp_post'),
        paint: { 'circle-radius': 4, 'circle-color': '#fde68a', 'circle-stroke-color': '#92400e', 'circle-stroke-width': 1 } });

      // CCTV cameras
      map.addLayer({ id: 'cctv', type: 'circle', source: 'topo-src',
        filter: eqFilter('cctv_camera'),
        paint: { 'circle-radius': 5, 'circle-color': '#ef4444', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });

      // Water tanks / points
      map.addLayer({ id: 'water-pts', type: 'circle', source: 'topo-src',
        filter: inFilter(['water_tank','water_point']),
        paint: { 'circle-radius': 5, 'circle-color': '#0ea5e9', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5 } });

      // Electric boxes
      map.addLayer({ id: 'elec-boxes', type: 'circle', source: 'topo-src',
        filter: inFilter(['electric_box','transformer','substation','generator']),
        paint: { 'circle-radius': 4, 'circle-color': '#eab308', 'circle-stroke-color': '#fff', 'circle-stroke-width': 1 } });

      // Furniture / misc
      map.addLayer({ id: 'furniture', type: 'circle', source: 'topo-src',
        filter: inFilter(['furniture','sign','bm_pillar','fire_safety']),
        paint: { 'circle-radius': 3, 'circle-color': '#94a3b8' } });

      /* ── Capture base filters for per-group visibility ── */
      TOPO_LAYER_IDS.forEach(id => {
        if (map.getLayer(id)) baseFiltersRef.current[id] = map.getFilter(id);
      });

      /* ── Underground layers ───────────────────────── */
      map.addLayer({ id: 'ug-water', type: 'line', source: 'ug-src',
        filter: eqFilter('water_pipe'),
        paint: { 'line-color': '#0ea5e9', 'line-width': 2.5, 'line-dasharray': [6,3] } });

      map.addLayer({ id: 'ug-drain', type: 'line', source: 'ug-src',
        filter: eqFilter('drainage'),
        paint: { 'line-color': '#10b981', 'line-width': 2.5, 'line-dasharray': [6,3] } });

      map.addLayer({ id: 'ug-elec', type: 'line', source: 'ug-src',
        filter: inFilter(['electrical_conduit','ht_line']),
        paint: { 'line-color': '#f97316', 'line-width': 2.5, 'line-dasharray': [6,3] } });

      map.addLayer({ id: 'ug-telecom', type: 'line', source: 'ug-src',
        filter: eqFilter('metallic_cable'),
        paint: { 'line-color': '#a855f7', 'line-width': 2, 'line-dasharray': [5,4] } });

      map.addLayer({ id: 'ug-gas', type: 'line', source: 'ug-src',
        filter: eqFilter('gas_pipe'),
        paint: { 'line-color': '#eab308', 'line-width': 2, 'line-dasharray': [5,4] } });

      /* ── Highlight overlay layers (above features, below labels) ────── */
      const NO_MATCH = ['==', ['get', 'asset_type'], '___nomatch___'];
      map.addLayer({ id: 'hl-fill', type: 'fill', source: 'topo-src',
        filter: NO_MATCH,
        paint: { 'fill-color': '#f59e0b', 'fill-opacity': 0.38 } });
      map.addLayer({ id: 'hl-line', type: 'line', source: 'topo-src',
        filter: NO_MATCH,
        paint: { 'line-color': '#f59e0b', 'line-width': 4, 'line-opacity': 0.9 } });
      map.addLayer({ id: 'hl-circle-halo', type: 'circle', source: 'topo-src',
        filter: NO_MATCH,
        paint: { 'circle-radius': 16, 'circle-color': '#f59e0b', 'circle-opacity': 0.22 } });
      map.addLayer({ id: 'hl-circle', type: 'circle', source: 'topo-src',
        filter: NO_MATCH,
        paint: { 'circle-radius': 10, 'circle-color': '#f59e0b', 'circle-stroke-color': '#fff', 'circle-stroke-width': 2, 'circle-opacity': 0.85 } });

      /* ── Labels: use actual DXF layer names, only fix surveyor typos ── */
      // MapLibre expression: reads dxf_layer, applies typo corrections, falls back to raw value
      const realName = [
        'match', ['get', 'dxf_layer'],
        ...Object.entries(TYPO_CORRECTIONS).flat(),
        ['get', 'dxf_layer'],  // fallback — exact surveyor layer name
      ];

      const lbl = (id, src, filter, opts = {}) => ({
        id, type: 'symbol', source: src, filter,
        minzoom: opts.minzoom ?? 15.5,
        layout: {
          'text-field': realName,
          'text-font': ['Noto Sans Regular'],
          'text-size': opts.size ?? 11,
          'text-anchor': 'center',
          'text-max-width': opts.maxWidth ?? 7,
          'text-allow-overlap': false,
          'text-padding': 3,
          'symbol-placement': 'point',
        },
        paint: {
          'text-color': opts.color ?? '#1e293b',
          'text-halo-color': 'rgba(255,255,255,0.92)',
          'text-halo-width': 1.6,
        },
      });

      // Buildings & structures
      map.addLayer(lbl('lbl-buildings', 'topo-src', inFilter([...BUILDING_TYPES]), { size: 11 }));

      // Sports & recreation
      map.addLayer(lbl('lbl-sports', 'topo-src', inFilter(SPORTS_TYPES), { size: 11, color: '#166534' }));

      // Green belt / nursery / park
      map.addLayer(lbl('lbl-green', 'topo-src', inFilter(GREEN_TYPES), { size: 10, color: '#15803d' }));

      // Water bodies & swimming pool
      map.addLayer(lbl('lbl-water', 'topo-src', inFilter(['water_body', 'swimming_pool']), { size: 10, color: '#0369a1' }));

      // Gates
      map.addLayer(lbl('lbl-gates', 'topo-src', eqFilter('gate'), { size: 10, color: '#c2410c', minzoom: 16 }));

      // Manholes
      map.addLayer(lbl('lbl-manholes', 'topo-src', eqFilter('manhole'), { size: 9, color: '#4338ca', minzoom: 17 }));

      // Water tanks / hand pumps
      map.addLayer(lbl('lbl-water-pts', 'topo-src', inFilter(['water_tank', 'water_point']), { size: 10, color: '#0369a1', minzoom: 16 }));

      // Watch towers / mobile towers
      map.addLayer(lbl('lbl-watch', 'topo-src', inFilter(['watch_tower', 'mobile_tower']), { size: 10, minzoom: 16 }));

      // Underground — label along the line using real DXF layer name
      map.addLayer({
        id: 'lbl-underground', type: 'symbol', source: 'ug-src',
        minzoom: 17,
        layout: {
          'text-field': realName,
          'text-font': ['Noto Sans Regular'],
          'text-size': 9,
          'symbol-placement': 'line',
          'text-max-angle': 30,
          'text-allow-overlap': false,
        },
        paint: {
          'text-color': '#475569',
          'text-halo-color': 'rgba(255,255,255,0.9)',
          'text-halo-width': 1.2,
        },
      });

      // DXF text annotations (Text layer entities from surveyor's drawing)
      map.addLayer({
        id: 'lbl-dxf-text', type: 'symbol', source: 'labels-src',
        minzoom: 15,
        layout: {
          'text-field': ['get', 'text'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 10,
          'text-anchor': 'center',
          'text-max-width': 10,
          'text-allow-overlap': false,
          'text-padding': 2,
        },
        paint: {
          'text-color': '#334155',
          'text-halo-color': 'rgba(255,255,255,0.85)',
          'text-halo-width': 1.4,
        },
      });

      /* ── Click interactions ────────────────────────── */
      // Priority order: points → lines → specific fills → large area fills
      // A single handler prevents green-fill overwriting sports-fill when they overlap
      const CLICK_PRIORITY = [
        'gates','manholes','poles','lamps','cctv','water-pts','elec-boxes','furniture','trees',
        'ug-water','ug-drain','ug-elec','ug-telecom','ug-gas',
        'roads','footpaths','fences',
        'buildings-fill','sports-fill','water-fill',
        'green-fill','paved-fill',
      ];

      const allClickable = new Set(CLICK_PRIORITY);
      const floorPlanLayers = new Set(['buildings-fill', 'sports-fill', 'water-fill']);

      // Cursor: pointer when hovering any clickable layer
      CLICK_PRIORITY.forEach(id => {
        map.on('mouseenter', id, () => { map.getCanvas().style.cursor = 'pointer'; });
        map.on('mouseleave', id, () => { map.getCanvas().style.cursor = ''; });
      });

      // Single click handler — stops at the highest-priority layer that has a feature
      map.on('click', e => {
        for (const layerId of CLICK_PRIORITY) {
          const features = map.queryRenderedFeatures(e.point, { layers: [layerId] });
          if (!features.length) continue;

          const feat  = features[0];
          const props = feat.properties;

          if (floorPlanLayers.has(layerId) && onBuildingClickRef.current) {
            const handled = onBuildingClickRef.current(props);
            if (handled) return;
          }

          const assets = buildingAssetsRef.current?.[props.dxf_layer] ?? null;
          if (popupRef.current) { popupRef.current.remove(); popupRef.current = null; }
          popupRef.current = new maplibregl.Popup({ maxWidth: '260px', offset: 12 })
            .setLngLat(e.lngLat)
            .setHTML(buildPopup(props, assets))
            .addTo(map);
          return; // stop — don't let lower-priority layers fire
        }
      });

      onMapReady?.(map);

      // Premium intro: south-up → north-up with zoom-in
      setTimeout(() => {
        map.easeTo({
          center, bearing, pitch, zoom,
          duration: 3800,
          easing: t => 1 - Math.pow(1 - t, 3), // cubic ease-out
        });
      }, 350);
    });

    mapRef.current = map;
    return () => { popupRef.current?.remove(); map.remove(); mapRef.current = null; onMapReady?.(null); };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Update source data when data props change (no camera movement)
  const EMPTY_FC = { type: 'FeatureCollection', features: [] };
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => {
      map.getSource('topo-src')?.setData(topo        ?? EMPTY_FC);
      map.getSource('ug-src')?.setData(underground   ?? EMPTY_FC);
      map.getSource('labels-src')?.setData(labels    ?? EMPTY_FC);
    };
    if (map.isStyleLoaded()) apply(); else map.once('load', apply);
  }, [topo, underground, labels]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fly camera only when complex changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const fly = () => map.flyTo({ center, zoom, duration: 900, essential: true });
    if (map.isStyleLoaded()) fly(); else map.once('load', fly);
  }, [complexId, center, zoom]); // eslint-disable-line react-hooks/exhaustive-deps

  // Toggle label visibility
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    LABEL_LAYER_IDS.forEach(id => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', showLabels ? 'visible' : 'none');
    });
  }, [showLabels]);

  // Filter topo layers to hide features whose dxf_layer is in hiddenDxfLayers
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const hidden = hiddenDxfLayers ?? [];
    TOPO_LAYER_IDS.forEach(id => {
      if (!map.getLayer(id)) return;
      const base = baseFiltersRef.current[id];
      if (!base) return;
      if (hidden.length === 0) {
        map.setFilter(id, base);
      } else {
        map.setFilter(id, ['all', base, ['!', ['in', ['get', 'dxf_layer'], ['literal', hidden]]]]);
      }
    });
  }, [hiddenDxfLayers]);

  // Update highlight layers when highlightType changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const NO_MATCH = ['==', ['get', 'asset_type'], '___nomatch___'];
    if (!highlightType) {
      ['hl-fill','hl-line','hl-circle-halo','hl-circle'].forEach(id => {
        if (map.getLayer(id)) map.setFilter(id, NO_MATCH);
      });
      return;
    }
    const typeMatch = ['==', ['get', 'dxf_layer'], highlightType];
    const isPoint   = ['==', ['geometry-type'], 'Point'];
    const notPoint  = ['!=', ['geometry-type'], 'Point'];
    if (map.getLayer('hl-fill'))        map.setFilter('hl-fill',        ['all', typeMatch, ['==', ['geometry-type'], 'Polygon']]);
    if (map.getLayer('hl-line'))        map.setFilter('hl-line',        ['all', typeMatch, notPoint]);
    if (map.getLayer('hl-circle-halo')) map.setFilter('hl-circle-halo', ['all', typeMatch, isPoint]);
    if (map.getLayer('hl-circle'))      map.setFilter('hl-circle',      ['all', typeMatch, isPoint]);
  }, [highlightType]);

  const resetNorth = () => mapRef.current?.rotateTo(0, { duration: 500 });

  return (
    <div className="map-container" style={{ position: 'relative' }}>
      <div ref={containerRef} style={{ position: 'absolute', inset: 0 }} />
      <CompassRose bearing={mapBearing} onResetNorth={resetNorth} />
    </div>
  );
}
