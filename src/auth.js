// Demo-only client-side auth. Credentials ship in the JS bundle, so this is a
// presentation gate, not real security — swap for a backend before production.
const DEMO_USERS = [
  { id: 'ARK-SVY-2041', password: 'Survey@Ark#2026', name: 'Survey Administrator', role: 'Survey Division' },
];

const KEY = 'ark_session';

function store(remember) {
  return remember ? window.localStorage : window.sessionStorage;
}

export function login(userId, password, remember = false) {
  const user = DEMO_USERS.find(
    u => u.id.toLowerCase() === userId.trim().toLowerCase() && u.password === password
  );
  if (!user) return null;
  const session = { id: user.id, name: user.name, role: user.role, at: Date.now() };
  try { store(remember).setItem(KEY, JSON.stringify(session)); } catch { /* storage blocked */ }
  return session;
}

export function getSession() {
  try {
    const raw = sessionStorage.getItem(KEY) ?? localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function logout() {
  try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); } catch { /* ignore */ }
}
