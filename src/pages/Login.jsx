import { useState } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Mail, ShieldCheck, ArrowRight } from 'lucide-react';
import { login, getSession } from '../auth';

function ArkMark({ size = 44 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <rect width="48" height="48" rx="10" fill="#B8873E" />
      <path d="M12 35 L24 12 L36 35" fill="none" stroke="#1C1610" strokeWidth="3.4" strokeLinejoin="round" strokeLinecap="round" />
      <path d="M17.5 27.5 H30.5" stroke="#1C1610" strokeWidth="3" strokeLinecap="round" />
      <circle cx="24" cy="12" r="2.6" fill="#FAF6F0" />
    </svg>
  );
}

// Decorative topographic contour lines
function Contours() {
  const rings = Array.from({ length: 11 }, (_, i) => i);
  return (
    <svg className="login-contours" viewBox="0 0 600 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <g fill="none" stroke="currentColor" strokeWidth="1">
        {rings.map(i => {
          const s = 1 + i * 0.32;
          return (
            <path key={`a${i}`} transform={`translate(430 230) scale(${s}) translate(-430 -230)`}
              d="M430 170 C480 172 512 205 505 240 C498 278 455 292 420 285 C380 277 360 250 368 215 C375 188 398 168 430 170 Z" />
          );
        })}
        {rings.slice(0, 8).map(i => {
          const s = 1 + i * 0.38;
          return (
            <path key={`b${i}`} transform={`translate(140 620) scale(${s}) translate(-140 -620)`}
              d="M140 575 C182 572 205 600 198 632 C190 665 150 672 120 660 C92 648 85 620 98 598 C108 583 122 576 140 575 Z" />
          );
        })}
      </g>
    </svg>
  );
}

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (getSession()) return <Navigate to="/" replace />;

  const onSubmit = e => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter your email and password.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }
    setLoading(true);
    setTimeout(() => {
      const session = login(email, password, remember);
      setLoading(false);
      if (!session) {
        setError('Invalid email or password. Please try again.');
        return;
      }
      navigate(location.state?.from ?? '/', { replace: true });
    }, 650);
  };

  return (
    <div className="login">
      {/* ── Brand panel ── */}
      <aside className="login-brand">
        <Contours />
        <div className="login-brand-top">
          <ArkMark />
          <div>
            <div className="login-brand-name">ARK Services</div>
            <div className="login-brand-legal">Pvt. Ltd.</div>
          </div>
        </div>

        <div className="login-brand-mid">
          <p className="login-eyebrow">TopoView · Survey Intelligence</p>
          <h1 className="login-headline">
            Precision surveys,<br />mapped for decisions.
          </h1>
          <p className="login-lede">
            Topographical, utility and indoor survey data for every complex — in one secure,
            interactive portal.
          </p>
          <ul className="login-points">
            <li><span />Topographic &amp; contour mapping</li>
            <li><span />Underground utility networks</li>
            <li><span />Indoor floor plans &amp; asset registers</li>
          </ul>
        </div>

        <div className="login-brand-foot">
          © {new Date().getFullYear()} ARK Services Pvt. Ltd. All rights reserved.
        </div>
      </aside>

      {/* ── Form panel ── */}
      <main className="login-main">
        <div className="login-card">
          <div className="login-card-mobile-brand">
            <ArkMark size={36} />
            <span>ARK Services Pvt. Ltd.</span>
          </div>

          <h2 className="login-title">Sign in</h2>
          <p className="login-sub">Use your ARK Services credentials to access the survey portal.</p>

          <form onSubmit={onSubmit} noValidate>
            <label className="login-label" htmlFor="email">Work email</label>
            <div className="login-field">
              <Mail size={16} />
              <input id="email" type="email" autoComplete="email" placeholder="name@arkservices.in"
                value={email} onChange={e => setEmail(e.target.value)} autoFocus />
            </div>

            <div className="login-label-row">
              <label className="login-label" htmlFor="pw">Password</label>
              <button type="button" className="login-link"
                onClick={() => setError('Please contact your ARK Services administrator to reset your password.')}>
                Forgot password?
              </button>
            </div>
            <div className="login-field">
              <Lock size={16} />
              <input id="pw" type={showPw ? 'text' : 'password'} autoComplete="current-password"
                placeholder="Enter your password" value={password} onChange={e => setPassword(e.target.value)} />
              <button type="button" className="login-eye" onClick={() => setShowPw(v => !v)}
                aria-label={showPw ? 'Hide password' : 'Show password'}>
                {showPw ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            <label className="login-remember">
              <input type="checkbox" checked={remember} onChange={e => setRemember(e.target.checked)} />
              Keep me signed in on this device
            </label>

            {error && <div className="login-error" role="alert">{error}</div>}

            <button className="login-submit" type="submit" disabled={loading}>
              {loading ? <span className="login-spinner" /> : <>Sign in <ArrowRight size={16} /></>}
            </button>
          </form>

          <div className="login-secure">
            <ShieldCheck size={14} />
            Authorised personnel only. Access is monitored.
          </div>
        </div>
      </main>
    </div>
  );
}
