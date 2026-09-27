import { useEffect, useRef } from 'react';
import maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

// Blank canvas — no base map tiles, coordinates don't correspond to real geography
const BLANK_STYLE = {
  version: 8,
  glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf',
  sources: {},
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#f8fafc' } },
  ],
};

function dataBbox(geojson) {
  let minLon = Infinity, minLat = Infinity, maxLon = -Infinity, maxLat = -Infinity;
  (geojson?.features ?? []).forEach(f => {
    const g = f.geometry;
    const pts = g.type === 'Polygon' ? g.coordinates[0]
               : g.type === 'LineString' ? g.coordinates
               : [];
    pts.forEach(([lon, lat]) => {
      if (lon < minLon) minLon = lon;
      if (lat < minLat) minLat = lat;
      if (lon > maxLon) maxLon = lon;
      if (lat > maxLat) maxLat = lat;
    });
  });
  if (!isFinite(minLon)) return null;
  return [[minLon, minLat], [maxLon, maxLat]];
}

function buildRoomPopup(props) {
  const sqm = props.area_sqm ? `${props.area_sqm.toFixed(2)} sqm` : '—';
  return `
    <div class="asset-popup">
      <div class="popup-header">
        <div class="popup-type">${props.name || 'Room'}</div>
        <div class="popup-label">${props.building || ''}</div>
      </div>
      <div class="popup-body">
        <div class="popup-row"><span>Area</span><span>${sqm}</span></div>
        <div class="popup-row"><span>Complex</span><span>${props.complex || ''}</span></div>
      </div>
    </div>`;
}

export default function IndoorView({ indoor, layers, complexId, selectedBuilding }) {
  const containerRef = useRef(null);
  const mapRef       = useRef(null);
  const popupRef     = useRef(null);

  useEffect(() => {
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: BLANK_STYLE,
      center: [77.3149, 28.6882],
      zoom: 17,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.addControl(new maplibregl.ScaleControl({ unit: 'metric' }), 'bottom-right');

    map.on('load', () => {
      map.resize();
      map.addSource('indoor-src', { type: 'geojson', data: indoor });

      const bbox = dataBbox(indoor);
      if (bbox) {
        map.fitBounds(bbox, { padding: 40, duration: 0, maxZoom: 20 });
        setTimeout(() => map.triggerRepaint(), 100);
      }

      map.addLayer({
        id: 'indoor-walls', type: 'line', source: 'indoor-src',
        filter: ['==', ['get', 'feature_type'], 'wall'],
        paint: { 'line-color': '#334155', 'line-width': 1.2, 'line-opacity': 0.85 },
      });

      map.addLayer({
        id: 'indoor-rooms-fill', type: 'fill', source: 'indoor-src',
        filter: ['==', ['get', 'feature_type'], 'room'],
        paint: { 'fill-color': '#f1ede8', 'fill-opacity': 0.8 },
      });
      map.addLayer({
        id: 'indoor-rooms-stroke', type: 'line', source: 'indoor-src',
        filter: ['==', ['get', 'feature_type'], 'room'],
        paint: { 'line-color': '#6b7280', 'line-width': 1.5 },
      });

      map.addLayer({
        id: 'indoor-doors', type: 'line', source: 'indoor-src',
        filter: ['==', ['get', 'feature_type'], 'door'],
        paint: { 'line-color': '#f97316', 'line-width': 1.2, 'line-opacity': 0.9 },
      });

      map.addLayer({
        id: 'indoor-windows', type: 'line', source: 'indoor-src',
        filter: ['==', ['get', 'feature_type'], 'window'],
        paint: { 'line-color': '#38bdf8', 'line-width': 1.5 },
      });

      map.addLayer({
        id: 'indoor-labels', type: 'symbol', source: 'indoor-src',
        filter: ['all', ['==', ['get', 'feature_type'], 'room'], ['==', ['get', 'is_label_room'], true]],
        layout: {
          'text-field': ['get', 'name'],
          'text-font': ['Noto Sans Bold'],
          'text-size': 11,
          'text-anchor': 'center',
          'text-offset': [0, -0.7],
          'text-max-width': 8,
          'text-allow-overlap': true,
          'text-ignore-placement': true,
        },
        paint: {
          'text-color': '#1e293b',
          'text-halo-color': 'rgba(255,255,255,0.95)',
          'text-halo-width': 1.5,
        },
      });

      map.addLayer({
        id: 'indoor-area-labels', type: 'symbol', source: 'indoor-src',
        filter: ['all',
          ['==', ['get', 'feature_type'], 'room'],
          ['==', ['get', 'is_label_room'], true],
          ['!=', ['get', 'area_sqm'], null],
        ],
        minzoom: 17,
        layout: {
          'text-field': ['concat', ['to-string', ['round', ['get', 'area_sqm']]], ' sqm'],
          'text-font': ['Noto Sans Regular'],
          'text-size': 9,
          'text-anchor': 'center',
          'text-offset': [0, 0.8],
          'text-allow-overlap': true,
          'text-ignore-placement': true,
        },
        paint: {
          'text-color': '#475569',
          'text-halo-color': 'rgba(255,255,255,0.9)',
          'text-halo-width': 1.2,
        },
      });

      map.on('mouseenter', 'indoor-rooms-fill', () => { map.getCanvas().style.cursor = 'pointer'; });
      map.on('mouseleave', 'indoor-rooms-fill', () => { map.getCanvas().style.cursor = ''; });
      map.on('click', 'indoor-rooms-fill', e => {
        const feat = e.features?.[0];
        if (!feat) return;
        if (popupRef.current) { popupRef.current.remove(); popupRef.current = null; }
        popupRef.current = new maplibregl.Popup({ maxWidth: '260px', offset: 12 })
          .setLngLat(e.lngLat)
          .setHTML(buildRoomPopup(feat.properties))
          .addTo(map);
      });
    });

    const ro = new ResizeObserver(() => map.resize());
    ro.observe(containerRef.current);

    mapRef.current = map;
    return () => { ro.disconnect(); popupRef.current?.remove(); map.remove(); mapRef.current = null; };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const apply = () => map.getSource('indoor-src')?.setData(indoor);
    if (map.isStyleLoaded()) apply(); else map.once('load', apply);
  }, [complexId, indoor]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selectedBuilding?.bbox) return;
    const [w, s, e, n] = selectedBuilding.bbox;
    const fly = () => map.fitBounds([[w, s], [e, n]], { padding: 40, duration: 700 });
    if (map.isStyleLoaded()) fly(); else map.once('load', fly);
  }, [selectedBuilding]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const set = (id, vis) => {
      if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', vis ? 'visible' : 'none');
    };
    set('indoor-walls',        layers.walls);
    set('indoor-rooms-fill',   layers.rooms);
    set('indoor-rooms-stroke', layers.rooms);
    set('indoor-doors',        layers.doors);
    set('indoor-windows',      layers.windows);
    set('indoor-labels',       layers.labels);
    set('indoor-area-labels',  layers.labels);
  }, [layers]);

  return <div ref={containerRef} className="map-container" />;
}
