import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Landing from './pages/Landing';
import Portal  from './pages/Portal';
import Login   from './pages/Login';
import { getSession } from './auth';

function RequireAuth({ children }) {
  const location = useLocation();
  if (!getSession()) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  return children;
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login"  element={<Login />} />
        <Route path="/"       element={<RequireAuth><Landing /></RequireAuth>} />
        <Route path="/portal" element={<RequireAuth><Portal /></RequireAuth>} />
        <Route path="*"       element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
