import { useState, useMemo, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import MapView from '../components/MapView';
import IndoorView from '../components/IndoorView';
import { LogOut } from 'lucide-react';
import { logout } from '../auth';
import { COMPLEXES, ALL_VIEW, getMapData, getInventory, getInventoryByLayer, ASSET_TYPES, ASSETS_DATA } from '../data/complexes';

// DXF layer display name corrections (matches MapView TYPO_CORRECTIONS)
const DXF_DISPLAY = {
  'Chambers (DCH_CHM_WCHM)': 'Chambers',
  'Seftic Tank_Tank':         'Septic Tank',
  'Basket Ball  Playground':  'Basketball Court',
  'Volleyball Play Groud':    'Volleyball Court',
  'Sketing Area':             'Skating Area',
  'Fountion':                 'Fountain',
  'Swimming Poll':            'Swimming Pool',
  'BBumboo Tree':             'Bamboo Tree',
  'Green_Belt':               'Green Belt',
  'Draft Wall':               'Wall',
  'Fence Wire':               'Fence',
  'Tree-0 Bellow 0.30CM':    'Trees (< 30cm)',
  'Tree-1 0.30CM TO 0.60CM': 'Trees (30–60cm)',
  'Tree-2 0.60CM TO 0.90CM': 'Trees (60–90cm)',
  'Tree-3 0.90CM. TO 1.80CM':'Trees (90cm–1.8m)',
  'Tree-4 1.80CM TO ABOVE':  'Trees (> 1.8m)',
  'Gym Area':                 'Gym',
  'Foofball Ground':          'Football Ground',
  'Existing Matellaed Road':  'Metalled Road',
  'Building Residency':       'Residential Building',
  'Building _Glass':          'Glass Building',
  'Culvert_Brdige':           'Culvert / Bridge',
  'Electric J Box':           'Electric J-Box',
  'Main Hole':                'Manhole',
  'Drain Hole':               'Drain Chamber',
  'Sign Board':               'Sign Board',
};
const dxfLabel = (layer) => DXF_DISPLAY[layer] || layer;

// Groups keyed by actual DXF layer names — items shown only if count > 0
const INVENTORY_GROUPS = [
  {
    heading: 'Structures',
    items: [
      { key: 'Building Commercial',       color: '#64748b' },
      { key: 'Shed',                      color: '#64748b' },
      { key: 'Semi Pucca Building',       color: '#64748b' },
      { key: 'Electric Room',             color: '#64748b' },
      { key: 'Toilet',                    color: '#64748b' },
      { key: 'Building Residency',        color: '#64748b' },
      { key: 'Building UC',               color: '#64748b' },
      { key: 'Building _Glass',           color: '#64748b' },
      { key: 'Temple',                    color: '#64748b' },
      { key: 'Watch Tower',               color: '#64748b' },
      { key: 'Mobile Tower',              color: '#64748b' },
      { key: 'Compound Wall',             color: '#1e293b' },
      { key: 'Fence Wire',                color: '#78716c' },
      { key: 'Draft Wall',                color: '#78716c' },
      { key: 'Retaining Wall',            color: '#78716c' },
      { key: 'Gate',                      color: '#f97316' },
      { key: 'Stair',                     color: '#94a3b8' },
      { key: 'Ramp',                      color: '#94a3b8' },
      { key: 'Pier',                      color: '#94a3b8' },
      { key: 'Chabutra',                  color: '#94a3b8' },
      { key: 'Culvert_Brdige',            color: '#94a3b8' },
      { key: 'Flag Pole',                 color: '#94a3b8' },
      { key: 'Porch',                     color: '#94a3b8' },
      { key: 'Fountion',                  color: '#38bdf8' },
    ],
  },
  {
    heading: 'Sports & Recreation',
    items: [
      { key: 'Tennis Court',              color: '#16a34a' },
      { key: 'Badminton Court',           color: '#15803d' },
      { key: 'Cricket Ground',            color: '#166534' },
      { key: 'Basket Ball  Playground',   color: '#14532d' },
      { key: 'Volleyball Play Groud',     color: '#4ade80' },
      { key: 'Sketing Area',             color: '#86efac' },
      { key: 'Gym Area',                  color: '#22c55e' },
      { key: 'Yoga Area',                 color: '#4ade80' },
      { key: 'Swimming Poll',             color: '#38bdf8' },
      { key: 'Play Ground',               color: '#86efac' },
      { key: 'Sports Game',               color: '#86efac' },
      { key: 'Foofball Ground',           color: '#86efac' },
      { key: 'Kabaddi Khel Ground',       color: '#86efac' },
    ],
  },
  {
    heading: 'Greenery & Open Areas',
    items: [
      { key: 'Green_Belt',                color: '#22c55e' },
      { key: 'Nursery',                   color: '#16a34a' },
      { key: 'Park-Garden',              color: '#16a34a' },
      { key: 'Tree Plantation',           color: '#15803d' },
      { key: 'Tree',                      color: '#15803d' },
      { key: 'BBumboo Tree',              color: '#15803d' },
      { key: 'Tree-0 Bellow 0.30CM',      color: '#15803d' },
      { key: 'Tree-1 0.30CM TO 0.60CM',   color: '#15803d' },
      { key: 'Tree-2 0.60CM TO 0.90CM',   color: '#15803d' },
      { key: 'Tree-3 0.90CM. TO 1.80CM',  color: '#15803d' },
      { key: 'Tree-4 1.80CM TO ABOVE',    color: '#15803d' },
      { key: 'Paved Tiles',               color: '#e2e8f0' },
      { key: 'Plateform',                 color: '#e2e8f0' },
      { key: 'Parking',                   color: '#cbd5e1' },
    ],
  },
  {
    heading: 'Roads & Paths',
    items: [
      { key: 'PCC Road',                  color: '#94a3b8' },
      { key: 'Existing Matellaed Road',   color: '#94a3b8' },
      { key: 'Divider',                   color: '#94a3b8' },
      { key: 'Footpath',                  color: '#c4a882' },
      { key: 'Open Drain',                color: '#6ee7b7' },
    ],
  },
  {
    heading: 'Utilities (Above Ground)',
    items: [
      { key: 'Lamp Pole',                 color: '#fde68a' },
      { key: 'Electric Pole',             color: '#f59e0b' },
      { key: 'Telephone Pole',            color: '#f59e0b' },
      { key: 'Electric J Box',            color: '#eab308' },
      { key: 'Earth Pit',                 color: '#eab308' },
      { key: 'CCTV',                      color: '#ef4444' },
      { key: 'Main Hole',                 color: '#6366f1' },
      { key: 'Chambers (DCH_CHM_WCHM)',   color: '#6366f1' },
      { key: 'Drain Hole',                color: '#6366f1' },
      { key: 'Water Tank',                color: '#0ea5e9' },
      { key: 'Seftic Tank_Tank',          color: '#0ea5e9' },
      { key: 'Bore Well',                 color: '#7dd3fc' },
      { key: 'Hand Pump',                 color: '#7dd3fc' },
      { key: 'Generator',                 color: '#ca8a04' },
      { key: 'Fire Box',                  color: '#dc2626' },
      { key: 'Fire Point',                color: '#dc2626' },
      { key: 'Sign Board',                color: '#94a3b8' },
      { key: 'Sitting Bench',             color: '#94a3b8' },
      { key: 'Chairs',                    color: '#94a3b8' },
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
  const [layerVisibility, setLayerVisibility] = useState(
    () => {
      const vis = {};
      INVENTORY_GROUPS.forEach(g => g.items.forEach(i => { vis[i.key] = true; }));
      return vis;
    }
  );
  const [showLabels, setShowLabels] = useState(true);
  const [legendOpen, setLegendOpen]       = useState(false);
  const toggleLegend = () => setLegendOpen(o => !o);
  const [showIndoor, setShowIndoor]         = useState(false);
  const [indoorLayers, setIndoorLayers]     = useState({ walls: true, rooms: true, doors: true, windows: true, labels: true });
  const toggleIndoorLayer = (key) => setIndoorLayers(prev => ({ ...prev, [key]: !prev[key] }));
  const [showTopoLayer, setShowTopoLayer]     = useState(true);
  const [showUnderground, setShowUnderground] = useState(true);
  const [ugVisibility, setUgVisibility]     = useState({ water_pipe: true, drainage: true, electrical_conduit: true, metallic_cable: true });
  const toggleUgLayer = (key) => setUgVisibility(prev => ({ ...prev, [key]: !prev[key] }));
  const [assetModal, setAssetModal]       = useState(null); // { buildingName, assets } | null
  const mapData        = useMemo(() => getMapData(activeComplex), [activeComplex]);
  const inventory      = useMemo(() => getInventory(activeComplex), [activeComplex]);
  const layerInventory = useMemo(() => getInventoryByLayer(activeComplex), [activeComplex]);
  const total          = useMemo(() => Object.values(inventory).reduce((a,b) => a+b, 0), [inventory]);

  const hiddenDxfLayers = useMemo(
    () => Object.entries(layerVisibility).filter(([, v]) => !v).map(([k]) => k),
    [layerVisibility]
  );

  // Compute what to actually pass to MapView — empty FC when toggled off
  const EMPTY_FC = { type: 'FeatureCollection', features: [] };
  const topoData = useMemo(
    () => showTopoLayer ? mapData.topo : EMPTY_FC,
    [showTopoLayer, mapData.topo] // eslint-disable-line react-hooks/exhaustive-deps
  );
  const undergroundData = useMemo(() => {
    if (!showUnderground || !mapData.underground) return EMPTY_FC;
    const hidden = Object.entries(ugVisibility).filter(([,v]) => !v).map(([k]) => k);
    if (hidden.length === 0) return mapData.underground;
    return {
      type: 'FeatureCollection',
      features: mapData.underground.features.filter(f => !hidden.includes(f.properties.asset_type)),
    };
  }, [showUnderground, ugVisibility, mapData.underground]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleDxfLayer = (key) => setLayerVisibility(prev => ({ ...prev, [key]: !prev[key] }));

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

  const camConfig = useMemo(() => {
    if (activeComplex === 'all') return ALL_VIEW;
    const c = COMPLEXES.find(c => c.id === activeComplex);
    return { center: c.center, zoom: c.zoom, pitch: c.pitch ?? 0, bearing: c.bearing ?? 0 };
  }, [activeComplex]);

  const activeInfo  = COMPLEXES.find(c => c.id === activeComplex) ?? null;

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
          <button className="signout-btn" title="Sign out"
            onClick={() => { logout(); navigate('/login', { replace: true }); }}>
            <LogOut size={14} />
          </button>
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

          {/* Internal Drawing toggle */}
          <div className="sidebar-section">
            <button
              onClick={() => setShowIndoor(v => !v)}
              style={{
                width: '100%',
                padding: '9px 14px',
                background: showIndoor ? 'var(--gold)' : 'var(--ink)',
                color: '#fff',
                border: 'none',
                borderRadius: 'var(--r-sm)',
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 8,
                transition: 'background .15s',
              }}
            >
              <span style={{ fontSize: 15 }}>⬡</span>
              {showIndoor ? 'Topo Survey' : 'Internal Drawing'}
            </button>
          </div>

          {showIndoor ? (
            /* Indoor layer controls */
            <div className="sidebar-section">
              <p className="sidebar-heading">Floor Plan Layers</p>
              {[
                { key: 'rooms',   label: 'Rooms',   color: '#6b7280' },
                { key: 'walls',   label: 'Walls',   color: '#334155' },
                { key: 'doors',   label: 'Doors',   color: '#f97316' },
                { key: 'windows', label: 'Windows', color: '#38bdf8' },
                { key: 'labels',  label: 'Labels',  color: '#1e293b' },
              ].map(({ key, label, color }) => {
                const isOn = indoorLayers[key];
                return (
                  <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 0', gap: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, flexShrink: 0 }} />
                      <span style={{ fontSize: 12, color: isOn ? 'var(--text)' : 'var(--text-muted)' }}>{label}</span>
                    </div>
                    <div className={`toggle ${isOn ? 'on' : ''}`} style={{ transform: 'scale(0.8)', transformOrigin: 'right center' }} onClick={() => toggleIndoorLayer(key)} />
                  </div>
                );
              })}
            </div>
          ) : (
            <>
              {/* Topo layer toggles */}
              <div className="sidebar-section">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: showTopoLayer ? 8 : 0 }}>
                  <p className="sidebar-heading" style={{ margin: 0 }}>Topo Survey</p>
                  <div className={`toggle ${showTopoLayer ? 'on' : ''}`} style={{ transform: 'scale(0.8)', transformOrigin: 'right center' }} onClick={() => setShowTopoLayer(v => !v)} />
                </div>
                {showTopoLayer && INVENTORY_GROUPS.map(group => {
                  const visibleItems = group.items.filter(i => (layerInventory[i.key] ?? 0) > 0);
                  if (visibleItems.length === 0) return null;
                  return (
                    <div key={group.heading} style={{ marginBottom: 12 }}>
                      <p style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.07em', textTransform: 'uppercase', color: 'var(--gold)', marginBottom: 6, marginTop: 4 }}>
                        {group.heading}
                      </p>
                      {visibleItems.map(({ key, color }) => {
                        const cnt = layerInventory[key] ?? 0;
                        const isOn = layerVisibility[key] ?? true;
                        return (
                          <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 0', gap: 8 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 7, flex: 1, minWidth: 0 }}>
                              <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, flexShrink: 0 }} />
                              <span style={{ fontSize: 12, color: isOn ? 'var(--text)' : 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {dxfLabel(key)}
                              </span>
                              <span style={{ fontSize: 11, color: 'var(--text-muted)', marginLeft: 'auto', flexShrink: 0 }}>{cnt}</span>
                            </div>
                            <div className={`toggle ${isOn ? 'on' : ''}`} style={{ transform: 'scale(0.8)', transformOrigin: 'right center', flexShrink: 0 }} onClick={() => toggleDxfLayer(key)} />
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
                {showTopoLayer && (
                  <div style={{ borderTop: '1px solid var(--border)', paddingTop: 10, marginTop: 4 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#1e293b', flexShrink: 0 }} />
                        <span style={{ fontSize: 12, color: showLabels ? 'var(--text)' : 'var(--text-muted)' }}>Labels</span>
                      </div>
                      <div className={`toggle ${showLabels ? 'on' : ''}`} style={{ transform: 'scale(0.8)', transformOrigin: 'right center' }} onClick={() => setShowLabels(v => !v)} />
                    </div>
                  </div>
                )}
              </div>

              {/* Underground utilities */}
              <div className="sidebar-section">
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 }}>
                  <p className="sidebar-heading" style={{ margin: 0 }}>Underground Utilities</p>
                  <div className={`toggle ${showUnderground ? 'on' : ''}`} style={{ transform: 'scale(0.8)', transformOrigin: 'right center' }} onClick={() => setShowUnderground(v => !v)} />
                </div>
                {showUnderground && [
                  { key: 'water_pipe',         label: 'Water Lines',   color: '#0ea5e9' },
                  { key: 'drainage',            label: 'Sewer / Drain', color: '#10b981' },
                  { key: 'electrical_conduit',  label: 'Electrical',    color: '#f97316' },
                  { key: 'metallic_cable',      label: 'Metallic Cable', color: '#a855f7' },
                ].map(({ key, label, color }) => {
                  const isOn = ugVisibility[key];
                  return (
                    <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '4px 0', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                        <span style={{ width: 18, height: 3, background: color, borderRadius: 2, flexShrink: 0 }} />
                        <span style={{ fontSize: 12, color: isOn ? 'var(--text)' : 'var(--text-muted)' }}>{label}</span>
                      </div>
                      <div className={`toggle ${isOn ? 'on' : ''}`} style={{ transform: 'scale(0.8)', transformOrigin: 'right center' }} onClick={() => toggleUgLayer(key)} />
                    </div>
                  );
                })}
              </div>

              {/* Complex info */}
              {activeInfo && (
                <div className="sidebar-section">
                  <p className="sidebar-heading">Complex Info</p>
                  <div className="complex-info-row"><span>Name</span><span>{activeInfo.name}</span></div>
                  <div className="complex-info-row"><span>Location</span><span>{activeInfo.location}</span></div>
                  <div className="complex-info-row"><span>Area</span><span>{activeInfo.area}</span></div>
                  <div className="complex-info-row"><span>Total Features</span><span>{total}</span></div>
                </div>
              )}
            </>
          )}


        </aside>

        {showIndoor ? (
          <IndoorView
            indoor={mapData.indoor}
            layers={indoorLayers}
            complexId={activeComplex}
          />
        ) : (
          <MapView
            topo={topoData}
            underground={undergroundData}
            labels={showTopoLayer ? mapData.labels : EMPTY_FC}
            hiddenDxfLayers={hiddenDxfLayers}
            showLabels={showLabels}
            center={camConfig.center}
            zoom={camConfig.zoom}
            pitch={camConfig.pitch}
            bearing={camConfig.bearing}
            complexId={activeComplex}
            onMapReady={handleMapReady}
            buildingAssets={buildingAssets}
            onBuildingClick={handleBuildingClick}
            highlightType={null}
          />
        )}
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

    </div>
  );
}
