import { useState, useMemo, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import MapView from '../components/MapView';
import { COMPLEXES, ALL_VIEW, getMapData, getInventory, getAssetTotals, ASSET_TYPES, ASSETS_DATA } from '../data/complexes';

const INVENTORY_GROUPS = [
  {
    heading: 'Structures',
    items: [
      { key: 'building',      label: 'Buildings',       color: '#64748b' },
      { key: 'compound_wall', label: 'Compound Wall',   color: '#1e293b' },
      { key: 'fence',         label: 'Fences / Walls',  color: '#78716c' },
      { key: 'gate',          label: 'Gates',           color: '#f97316' },
    ],
  },
  {
    heading: 'Sports & Recreation',
    items: [
      { key: 'tennis_court',     label: 'Tennis Courts',     color: '#16a34a' },
      { key: 'badminton_court',  label: 'Badminton Courts',  color: '#15803d' },
      { key: 'cricket_ground',   label: 'Cricket Grounds',   color: '#166534' },
      { key: 'basketball_court', label: 'Basketball Courts', color: '#14532d' },
      { key: 'volleyball_court', label: 'Volleyball Courts', color: '#4ade80' },
      { key: 'skating_area',     label: 'Skating Area',      color: '#86efac' },
      { key: 'gym',              label: 'Gym',               color: '#22c55e' },
      { key: 'yoga_area',        label: 'Yoga Area',         color: '#4ade80' },
      { key: 'swimming_pool',    label: 'Swimming Pools',    color: '#38bdf8' },
      { key: 'playground',       label: 'Playgrounds',       color: '#86efac' },
    ],
  },
  {
    heading: 'Greenery & Open Areas',
    items: [
      { key: 'green_belt', label: 'Green Belt / Nursery', color: '#22c55e' },
      { key: 'park',       label: 'Parks / Gardens',      color: '#16a34a' },
      { key: 'tree',       label: 'Trees',                color: '#15803d' },
      { key: 'water_body', label: 'Water Bodies',         color: '#38bdf8' },
    ],
  },
  {
    heading: 'Roads & Paths',
    items: [
      { key: 'road',       label: 'Roads',      color: '#94a3b8' },
      { key: 'footpath',   label: 'Footpaths',  color: '#c4a882' },
      { key: 'paved_area', label: 'Paved Areas', color: '#e2e8f0' },
      { key: 'parking',    label: 'Parking',    color: '#cbd5e1' },
    ],
  },
  {
    heading: 'Utilities (Above Ground)',
    items: [
      { key: 'electric_pole', label: 'Electric Poles',  color: '#f59e0b' },
      { key: 'lamp_post',     label: 'Lamp Posts',      color: '#fde68a' },
      { key: 'electric_box',  label: 'Electric Boxes',  color: '#eab308' },
      { key: 'cctv_camera',   label: 'CCTV Cameras',    color: '#ef4444' },
      { key: 'manhole',       label: 'Manholes',        color: '#6366f1' },
      { key: 'water_tank',    label: 'Water Tanks',     color: '#0ea5e9' },
      { key: 'water_point',   label: 'Hand Pumps / Wells', color: '#7dd3fc' },
      { key: 'transformer',   label: 'Transformers',    color: '#eab308' },
      { key: 'generator',     label: 'Generators',      color: '#ca8a04' },
      { key: 'fire_safety',   label: 'Fire Points',     color: '#dc2626' },
    ],
  },
];

const LEGEND_GROUPS = [
  {
    heading: 'Areas',
    cols: 1,
    items: [
      { label: 'Buildings',        color: '#cbd5e1', type: 'fill', stroke: '#475569' },
      { label: 'Sports Courts',    color: '#bbf7d0', type: 'fill', stroke: '#16a34a' },
      { label: 'Green Belt / Park',color: '#86efac', type: 'fill', stroke: null      },
      { label: 'Water Body',       color: '#bae6fd', type: 'fill', stroke: null      },
      { label: 'Paved / Parking',  color: '#e2e8f0', type: 'fill', stroke: '#94a3b8' },
    ],
  },
  {
    heading: 'Lines',
    cols: 1,
    items: [
      { label: 'Boundary / Wall', color: '#1e293b', type: 'line-thick' },
      { label: 'Roads',           color: '#94a3b8', type: 'line-road'  },
      { label: 'Footpaths',       color: '#c4a882', type: 'dash'       },
      { label: 'Fences',          color: '#78716c', type: 'dash'       },
    ],
  },
  {
    heading: 'Point Markers',
    cols: 2,
    items: [
      { label: 'Trees',         color: '#22c55e', type: 'dot-sm'  },
      { label: 'Gates',         color: '#f97316', type: 'dot'     },
      { label: 'Manholes',      color: '#6366f1', type: 'dot'     },
      { label: 'Elec. Poles',   color: '#f59e0b', type: 'dot'     },
      { label: 'Lamp Posts',    color: '#fde68a', type: 'dot-lamp'},
      { label: 'CCTV',          color: '#ef4444', type: 'dot'     },
      { label: 'Water Points',  color: '#0ea5e9', type: 'dot'     },
      { label: 'Elec. Boxes',   color: '#eab308', type: 'dot-sm'  },
    ],
  },
];

function LegendSwatch({ color, type, stroke }) {
  if (type === 'dot' || type === 'dot-sm')
    return (
      <span style={{
        display: 'inline-block',
        width: type === 'dot-sm' ? 8 : 11,
        height: type === 'dot-sm' ? 8 : 11,
        borderRadius: '50%',
        background: color,
        border: '1.5px solid rgba(0,0,0,.15)',
        flexShrink: 0,
      }} />
    );
  if (type === 'dot-lamp')
    return (
      <span style={{
        display: 'inline-block', width: 10, height: 10, borderRadius: '50%',
        background: color, border: '1.5px solid #92400e', flexShrink: 0,
      }} />
    );
  if (type === 'fill')
    return (
      <span style={{
        display: 'inline-block', width: 20, height: 12, borderRadius: 3,
        background: color,
        border: stroke ? `1.5px solid ${stroke}` : '1px solid rgba(0,0,0,.1)',
        flexShrink: 0,
      }} />
    );
  if (type === 'line-thick')
    return <span style={{ display:'inline-block', width:22, height:3, background:color, borderRadius:2, flexShrink:0 }} />;
  if (type === 'line-road')
    return <span style={{ display:'inline-block', width:22, height:5, background:color, borderRadius:3, flexShrink:0 }} />;
  // dash
  return (
    <span style={{
      display: 'inline-block', width: 22, height: 3, flexShrink: 0,
      background: `repeating-linear-gradient(90deg,${color} 0,${color} 5px,transparent 5px,transparent 9px)`,
    }} />
  );
}


export default function Portal() {
  const navigate = useNavigate();
  const [activeComplex, setActiveComplex] = useState('dda');
  const [layers, setLayers]               = useState({ topo: true, labels: true });
  const [inventoryOpen, setInventoryOpen] = useState(true);
  const [legendOpen, setLegendOpen]       = useState(false);
  const toggleLegend = () => setLegendOpen(o => !o);
  const [indoorModal, setIndoorModal]     = useState(null); // { dxfLayer } | null
  const [assetModal, setAssetModal]       = useState(null); // { buildingName, assets } | null
  const [highlightType, setHighlightType] = useState(null);

  const mapData     = useMemo(() => getMapData(activeComplex), [activeComplex]);
  const inventory   = useMemo(() => getInventory(activeComplex), [activeComplex]);
  const total       = useMemo(() => Object.values(inventory).reduce((a,b) => a+b, 0), [inventory]);
  const assetTotals = useMemo(() => getAssetTotals(activeComplex), [activeComplex]);

  // Lookup map: building_id or dxf_layer → asset data
  // building_id takes priority for buildings that have one (BC-01, SPB-01, SH-01…)
  const buildingAssets = useMemo(() => {
    const id   = activeComplex === 'all' ? 'dda' : activeComplex;
    const data = ASSETS_DATA[id];
    if (!data) return {};
    const b = data.buildings;
    // Sports / water — keyed by dxf_layer (no building_id on these polygons)
    const byLayer = {
      'Badminton court': b['Bedminton Hall'],
      'Gym Area':        b['12.GYM YOGA'],
      'Swimming Poll':   b['Swimming Pool'],
      'Tekando Room':    b['T.T.Room'],
      'Toilet':          b['11-Toilet'],
    };
    // All per-building entries (BC-XX, SPB-XX, SH-XX, named rooms…) — keyed by building_id
    return { ...b, ...byLayer };
  }, [activeComplex]);

  const mapInstanceRef = useRef(null);
  const handleMapReady = useCallback((map) => { mapInstanceRef.current = map; }, []);

  const flyToAssetType = useCallback((assetType) => {
    const map = mapInstanceRef.current;
    if (!map) return;
    const features = [
      ...(mapData.topo?.features ?? []),
      ...(mapData.underground?.features ?? []),
    ].filter(f => f.properties.asset_type === assetType);
    if (features.length === 0) return;

    let minLon = Infinity, minLat = Infinity, maxLon = -Infinity, maxLat = -Infinity;
    const expand = ([lon, lat]) => {
      if (lon < minLon) minLon = lon;
      if (lat < minLat) minLat = lat;
      if (lon > maxLon) maxLon = lon;
      if (lat > maxLat) maxLat = lat;
    };
    features.forEach(f => {
      const g = f.geometry;
      if (g.type === 'Point')           expand(g.coordinates);
      else if (g.type === 'LineString') g.coordinates.forEach(expand);
      else if (g.type === 'Polygon')    g.coordinates[0].forEach(expand);
    });

    if (features.length === 1 && features[0].geometry.type === 'Point') {
      map.flyTo({ center: features[0].geometry.coordinates, zoom: 19, duration: 800 });
    } else {
      map.fitBounds([[minLon, minLat], [maxLon, maxLat]], { padding: 80, maxZoom: 19, duration: 800 });
    }
  }, [mapData]);

  const camConfig = useMemo(() => {
    if (activeComplex === 'all') return ALL_VIEW;
    const c = COMPLEXES.find(c => c.id === activeComplex);
    return { center: c.center, zoom: c.zoom, pitch: c.pitch ?? 0, bearing: c.bearing ?? 0 };
  }, [activeComplex]);

  const activeInfo  = COMPLEXES.find(c => c.id === activeComplex) ?? null;
  const toggleLayer = key => setLayers(prev => ({ ...prev, [key]: !prev[key] }));
  const closeModal  = () => setIndoorModal(null);

  const TOPO_TO_BUILDING_NAME = {
    'Badminton court':    'Bedminton Hall',
    'Gym Area':           '12.GYM YOGA',
    'Swimming Poll':      'Swimming Pool',
    'Tekando Room':       'T.T. Room',
    'Toilet':             '11-Toilet',
    'Tennis':             'Tennis Courts',
    'Basket Ball ':       'Basketball Court',
    'voliball court':     'Volleyball Court',
    'Sketing Area':       'Skating Area',
    'Cricket Ground':     'Cricket Ground',
    'Yoga Area':          'Yoga Area',
    'Building Commercial':'Building',
    'Semi Pakka Building':'Semi-Pucca Building',
    'Shed':               'Shed',
    'Chabutra':           'Chabutra',
    'Fountion':           'Fountain',
  };

  // Called by MapView when a building/sport polygon is clicked — always opens modal
  const handleBuildingClick = useCallback((props) => {
    const dxfLayer   = props.dxf_layer || '';
    const buildingId = props.building_id || null;
    // Use building_id for unique lookup, fall back to dxf_layer for sports/water
    const lookupKey   = buildingId || dxfLayer;
    const assets      = buildingAssets[lookupKey] ?? null;
    const buildingName = buildingId
      ? `${TOPO_TO_BUILDING_NAME[dxfLayer] || dxfLayer} (${buildingId})`
      : (TOPO_TO_BUILDING_NAME[dxfLayer] || dxfLayer);
    setAssetModal({ buildingName, assets });
    return true;
  }, [buildingAssets]);

  return (
    <div className="portal">
      <nav className="portal-nav">
        <div className="portal-nav-logo" onClick={() => navigate('/')} title="Home">
          <span className="portal-nav-logo-icon">⬡</span>
          TopoView
        </div>

        <div className="portal-nav-tabs">
          {COMPLEXES.map(c => (
            <button key={c.id}
              className={`tab-btn ${activeComplex === c.id ? 'active' : ''}`}
              onClick={() => setActiveComplex(c.id)}
            >{c.shortName ?? c.name}</button>
          ))}
        </div>

        <div className="portal-nav-right">
          <button
            className={`legend-nav-btn${legendOpen ? ' active' : ''}`}
            onClick={toggleLegend}
          >
            <span>⬡</span> Legend
          </button>
          <span className="nav-badge">POC</span>
        </div>
      </nav>

      {/* Legend floating dropdown */}
      {legendOpen && (
        <>
          <div className="legend-backdrop" onClick={() => setLegendOpen(false)} />
          <div className="legend-dropdown">
            {LEGEND_GROUPS.map(group => (
              <div key={group.heading} className="legend-dropdown-col">
                <p className="legend-dropdown-heading">{group.heading}</p>
                <div style={{ display: 'grid', gridTemplateColumns: group.cols === 2 ? '1fr 1fr' : '1fr', gap: '7px 10px' }}>
                  {group.items.map(({ label, color, type, stroke }) => (
                    <div key={label} className="legend-dropdown-item">
                      <LegendSwatch color={color} type={type} stroke={stroke} />
                      <span>{label}</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="portal-body">
        <aside className="portal-sidebar">

          {/* Layer toggles */}
          <div className="sidebar-section">
            <p className="sidebar-heading">Layers</p>
            <div className="layer-item">
              <div className="layer-info">
                <span className="layer-dot topo" />
                <div>
                  <div className="layer-name">Topographical</div>
                  <div className="layer-desc">Structures, courts, roads, utilities</div>
                </div>
              </div>
              <div className={`toggle ${layers.topo ? 'on' : ''}`} onClick={() => toggleLayer('topo')} />
            </div>
            <div className="layer-item">
              <div className="layer-info">
                <span className="layer-dot" style={{ background: '#1e293b' }} />
                <div>
                  <div className="layer-name">Labels</div>
                  <div className="layer-desc">Feature names from survey drawing</div>
                </div>
              </div>
              <div className={`toggle ${layers.labels ? 'on' : ''}`} onClick={() => toggleLayer('labels')} />
            </div>
          </div>

          {/* Internal drawing */}
          <div className="sidebar-section">
            <button
              onClick={() => setIndoorModal({})}
              style={{
                width: '100%',
                padding: '9px 14px',
                background: 'var(--ink)',
                color: '#fff',
                border: 'none',
                borderRadius: 'var(--r-sm)',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <span style={{ fontSize: 15 }}>⬡</span>
              Internal Drawing
            </button>
          </div>

          {/* Complex info */}
          {activeInfo && (
            <div className="sidebar-section">
              <p className="sidebar-heading">Complex Info</p>
              <div className="complex-info-row"><span>Name</span><span>{activeInfo.name}</span></div>
              <div className="complex-info-row"><span>Location</span><span>{activeInfo.location}</span></div>
              <div className="complex-info-row"><span>Area</span><span>{activeInfo.area}</span></div>
              <div className="complex-info-row"><span>Total Assets</span><span>{total}</span></div>
            </div>
          )}

          {/* Inventory */}
          <div className="sidebar-section">
            <div style={{ display:'flex', justifyContent:'space-between', alignItems:'center', cursor:'pointer', userSelect:'none' }}
                 onClick={() => setInventoryOpen(o => !o)}>
              <p className="sidebar-heading" style={{ margin:0 }}>Inventory</p>
              <span style={{ fontSize:12, color:'var(--text-muted)' }}>{inventoryOpen ? '▲' : '▼'}</span>
            </div>
            {inventoryOpen && (
              <div style={{ marginTop:14 }}>
                {INVENTORY_GROUPS.map(group => {
                  const groupTotal = group.items.reduce((s,i) => s + (inventory[i.key] ?? 0), 0);
                  if (groupTotal === 0) return null;
                  return (
                    <div key={group.heading} style={{ marginBottom:16 }}>
                      <p style={{ fontSize:10, fontWeight:700, letterSpacing:'.07em', textTransform:'uppercase', color:'var(--gold)', marginBottom:8 }}>
                        {group.heading}
                      </p>
                      <div className="inventory-list">
                        {group.items.map(({ key, label, color }) => {
                          const cnt = inventory[key] ?? 0;
                          if (cnt === 0) return null;
                          return (
                            <div key={key} className="inventory-row inventory-row--clickable"
                              onClick={() => {
                                flyToAssetType(key);
                                setHighlightType(prev => prev === key ? null : key);
                              }}
                              title={highlightType === key ? 'Click to clear highlight' : `Zoom & highlight ${label}`}
                              style={highlightType === key ? { background:'#F7EDD8', borderRadius:6 } : {}}
                            >
                              <div className="inventory-row-label" style={highlightType === key ? { color:'#9E7230', fontWeight:600 } : {}}>
                                <span className="inventory-dot" style={{ background: color }} />
                                {label}
                              </div>
                              <span className="inventory-count">{cnt}</span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
                <div className="inventory-total">
                  <span>Total Assets</span>
                  <span>{total}</span>
                </div>
              </div>
            )}
          </div>

          {/* Building Equipment */}
          <div className="sidebar-section">
            <p className="sidebar-heading">Building Equipment</p>
            <div className="inventory-list">
              {ASSET_TYPES.map(({ key, label, icon }) => {
                const cnt = assetTotals[key] ?? 0;
                if (cnt === 0) return null;
                return (
                  <div key={key} className="inventory-row">
                    <div className="inventory-row-label">
                      <span style={{ fontSize: 13, lineHeight: 1 }}>{icon}</span>
                      {label}
                    </div>
                    <span className="inventory-count">{cnt}</span>
                  </div>
                );
              })}
              <div className="inventory-total" style={{ marginTop: 8 }}>
                <span>Total Assets</span>
                <span>{Object.values(assetTotals).reduce((a, b) => a + b, 0)}</span>
              </div>
            </div>
          </div>


        </aside>

        <MapView
          topo={mapData.topo}
          underground={null}
          labels={mapData.labels}
          layers={layers}
          center={camConfig.center}
          zoom={camConfig.zoom}
          pitch={camConfig.pitch}
          bearing={camConfig.bearing}
          complexId={activeComplex}
          onMapReady={handleMapReady}
          buildingAssets={buildingAssets}
          onBuildingClick={handleBuildingClick}
          highlightType={highlightType}
        />
      </div>

      {/* Building asset modal */}
      {assetModal && (
        <div className="indoor-modal-overlay" onClick={() => setAssetModal(null)}>
          <div className="asset-detail-modal" onClick={e => e.stopPropagation()}>
            <div className="indoor-modal-header">
              <div style={{ flex: 1 }}>
                <div className="indoor-modal-title">Building Assets</div>
                <div className="indoor-modal-sub">{assetModal.buildingName}</div>
              </div>
              <button className="indoor-modal-close" onClick={() => setAssetModal(null)}>✕</button>
            </div>
            {assetModal.assets ? (
              <>
                <div className="asset-detail-body">
                  {ASSET_TYPES.map(({ key, label, icon }) => {
                    const cnt = assetModal.assets[key] ?? 0;
                    return (
                      <div key={key} className={`asset-detail-card ${cnt === 0 ? 'zero' : ''}`}>
                        <div className="asset-detail-icon">{icon}</div>
                        <div className="asset-detail-count">{cnt}</div>
                        <div className="asset-detail-label">{label}</div>
                      </div>
                    );
                  })}
                </div>
                <div className="asset-detail-footer">
                  <span>Total building equipment</span>
                  <strong>{Object.values(assetModal.assets).reduce((a, b) => a + b, 0)}</strong>
                </div>
              </>
            ) : (
              <div style={{ padding: '40px 24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                <div style={{ fontSize: 36, marginBottom: 12 }}>📋</div>
                <div style={{ fontSize: 15, fontWeight: 600, marginBottom: 6 }}>Asset survey pending</div>
                <div style={{ fontSize: 13 }}>No asset data has been collected for this building yet.</div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Indoor floor plan modal — renders the PDF directly */}
      {indoorModal && (
        <div className="indoor-modal-overlay" onClick={closeModal}>
          <div className="indoor-modal" onClick={e => e.stopPropagation()}>
            <div className="indoor-modal-header">
              <div style={{ flex:1 }}>
                <div className="indoor-modal-title">Internal Drawing</div>
                <div className="indoor-modal-sub">Poorvi Delhi Khel Parisar — All Portions</div>
              </div>
              <button className="indoor-modal-close" onClick={closeModal}>✕</button>
            </div>
            <div style={{ flex:1, overflow:'hidden', background:'var(--cream-50)' }}>
              <img
                src="/floor_plan_internal.png"
                alt="Poorvi Delhi Khel Parisar Internal Drawing"
                style={{ width:'100%', height:'auto', display:'block', marginTop:'-23.5%' }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
