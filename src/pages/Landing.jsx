import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut } from 'lucide-react';
import { COMPLEXES, getInventory, getAssetTotals, ASSET_TYPES } from '../data/complexes';
import { getSession, logout } from '../auth';

// Placeholder complexes — show multi-complex capability even though only one is live
const PLACEHOLDER_COMPLEXES = [
  { id: 'siri',   name: 'Siri Fort Sports Complex',  location: 'South Delhi',   area: '~12 acres' },
  { id: 'yamuna', name: 'Yamuna Sports Complex',      location: 'East Delhi',    area: '~8 acres'  },
];

// Top survey asset types to display on the chart
const SURVEY_CHART_ITEMS = [
  { key: 'fence',            label: 'Fences',          color: '#78716c' },
  { key: 'tree',             label: 'Trees',            color: '#22c55e' },
  { key: 'building',         label: 'Buildings',        color: '#94a3b8' },
  { key: 'gate',             label: 'Gates',            color: '#f97316' },
  { key: 'electric_pole',    label: 'Electric Poles',   color: '#f59e0b' },
  { key: 'lamp_post',        label: 'Lamp Posts',       color: '#fde68a' },
  { key: 'manhole',          label: 'Manholes',         color: '#6366f1' },
  { key: 'cctv_camera',      label: 'CCTV Cameras',     color: '#ef4444' },
  { key: 'road',             label: 'Roads',            color: '#64748b' },
  { key: 'footpath',         label: 'Footpaths',        color: '#c4a882' },
];

function HBar({ value, max, color }) {
  const pct = max > 0 ? Math.max(2, (value / max) * 100) : 0;
  return (
    <div style={{ flex: 1, height: 7, background: '#EDE4D6', borderRadius: 4, overflow: 'hidden' }}>
      <div style={{ width: `${pct}%`, height: '100%', background: color, borderRadius: 4, transition: 'width .4s ease' }} />
    </div>
  );
}

export default function Landing() {
  const navigate = useNavigate();

  const inventory   = useMemo(() => getInventory('dda'), []);
  const assetTotals = useMemo(() => getAssetTotals('dda'), []);
  const totalSurvey = useMemo(() => Object.values(inventory).reduce((a, b) => a + b, 0), [inventory]);
  const totalMoney  = useMemo(() => Object.values(assetTotals).reduce((a, b) => a + b, 0), [assetTotals]);

  const surveyMax = useMemo(
    () => Math.max(...SURVEY_CHART_ITEMS.map(({ key }) => inventory[key] ?? 0)),
    [inventory]
  );
  const moneyMax = useMemo(
    () => Math.max(...ASSET_TYPES.map(({ key }) => assetTotals[key] ?? 0)),
    [assetTotals]
  );

  return (
    <div className="landing-v2">

      {/* ── Nav ── */}
      <nav className="lv2-nav">
        <div className="lv2-nav-logo">
          <span className="hero-logo-icon">⬡</span>
          TopoView
        </div>
        <div className="lv2-nav-right">
          <span className="lv2-nav-user">{getSession()?.name} · ARK Services Pvt. Ltd.</span>
          <button className="signout-btn" onClick={() => { logout(); navigate('/login', { replace: true }); }}>
            <LogOut size={14} /> Sign out
          </button>
        </div>
      </nav>

      {/* ── Hero ── */}
      <div className="lv2-hero">
        <div className="lv2-hero-inner">
          <div className="lv2-hero-left">
            <p className="lv2-eyebrow">DDA Survey Management Platform</p>
            <h1 className="lv2-title">Digital Survey<br />Portal</h1>
            <p className="lv2-sub">
              Replace printouts and AutoCAD files with an interactive map — view topographical surveys,
              underground utilities, indoor floor plans, and asset inventories across all complexes.
            </p>
          </div>

          {/* Stats 2×2 grid */}
          <div className="lv2-stats">
            {[
              { value: COMPLEXES.length, label: 'Live Complex' },
              { value: totalSurvey.toLocaleString(), label: 'Survey Assets' },
              { value: totalMoney, label: 'Building Equipment' },
              { value: ASSET_TYPES.length, label: 'Asset Types' },
            ].map(({ value, label }) => (
              <div key={label} className="lv2-stat">
                <div className="lv2-stat-value">{value}</div>
                <div className="lv2-stat-label">{label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="lv2-body">

        {/* ── Complexes ── */}
        <section className="lv2-section">
          <div className="lv2-section-head">
            <h2 className="lv2-section-title">Complexes</h2>
            <span className="lv2-section-note">Select a complex to open the map portal</span>
          </div>

          <div className="lv2-complex-grid">
            {/* Live complex */}
            {COMPLEXES.map(c => {
              const inv = getInventory(c.id);
              const at  = getAssetTotals(c.id);
              const tot = Object.values(inv).reduce((a, b) => a + b, 0);
              const mon = Object.values(at).reduce((a, b) => a + b, 0);
              return (
                <div key={c.id} className="lv2-complex-card live" onClick={() => navigate('/portal')}>
                  <div className="lv2-card-badge live">Live</div>
                  <div className="lv2-card-title">{c.name}</div>
                  <div className="lv2-card-location">{c.location} · {c.area}</div>
                  <div className="lv2-card-stats">
                    <div className="lv2-card-stat">
                      <span className="lv2-card-stat-val">{tot.toLocaleString()}</span>
                      <span className="lv2-card-stat-lbl">Survey assets</span>
                    </div>
                    <div className="lv2-card-stat">
                      <span className="lv2-card-stat-val">{mon}</span>
                      <span className="lv2-card-stat-lbl">Building Equipment</span>
                    </div>
                    <div className="lv2-card-stat">
                      <span className="lv2-card-stat-val">2</span>
                      <span className="lv2-card-stat-lbl">Map layers</span>
                    </div>
                  </div>
                  <button className="lv2-card-btn">Open Portal →</button>
                </div>
              );
            })}

            {/* Placeholder complexes */}
            {PLACEHOLDER_COMPLEXES.map(c => (
              <div key={c.id} className="lv2-complex-card locked">
                <div className="lv2-card-badge locked">Upcoming</div>
                <div className="lv2-card-title">{c.name}</div>
                <div className="lv2-card-location">{c.location} · {c.area}</div>
                <div className="lv2-card-placeholder-msg">
                  Survey data not yet uploaded
                </div>
                <button className="lv2-card-btn locked" disabled>Coming Soon</button>
              </div>
            ))}

            {/* Add new */}
            {/* <div className="lv2-complex-card add">
              <div className="lv2-add-icon">+</div>
              <div className="lv2-add-label">Onboard a New Complex</div>
              <div className="lv2-add-sub">Upload DXF files to generate the map automatically</div>
            </div> */}
          </div>
        </section>

        {/* ── Charts ── */}
        <section className="lv2-section">
          <div className="lv2-section-head">
            <h2 className="lv2-section-title">Asset Overview — Poorvi Delhi Khel Parisar</h2>
            <span className="lv2-section-note">Sample data · click any complex to explore</span>
          </div>

          <div className="lv2-charts">

            {/* Survey assets chart */}
            <div className="lv2-chart-card">
              <div className="lv2-chart-title">Survey Assets</div>
              <div className="lv2-chart-sub">Physical features mapped from DXF survey</div>
              <div className="lv2-chart-rows">
                {SURVEY_CHART_ITEMS.map(({ key, label, color }) => {
                  const val = inventory[key] ?? 0;
                  if (val === 0) return null;
                  return (
                    <div key={key} className="lv2-chart-row">
                      <span className="lv2-chart-label">{label}</span>
                      <HBar value={val} max={surveyMax} color={color} />
                      <span className="lv2-chart-val">{val}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Building Equipment assets chart */}
            <div className="lv2-chart-card">
              <div className="lv2-chart-title">Building Equipment</div>
              <div className="lv2-chart-sub">Tracked by survey team — maintenance & insurance</div>
              <div className="lv2-chart-rows">
                {ASSET_TYPES.map(({ key, label, icon }) => {
                  const val = assetTotals[key] ?? 0;
                  if (val === 0) return null;
                  return (
                    <div key={key} className="lv2-chart-row">
                      <span className="lv2-chart-label">{icon} {label}</span>
                      <HBar value={val} max={moneyMax} color="#B8873E" />
                      <span className="lv2-chart-val">{val}</span>
                    </div>
                  );
                })}
                <div className="lv2-chart-total">
                  <span>Total</span><strong>{totalMoney}</strong>
                </div>
              </div>
            </div>

          </div>
        </section>

      </div>

      <footer className="lv2-footer">
        TopoView POC · Internal Use Only · DDA Survey Division
      </footer>
    </div>
  );
}
