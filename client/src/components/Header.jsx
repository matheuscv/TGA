import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Header() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  async function handleLogout() {
    await logout();
    navigate('/login');
  }

  return (
    <header style={{ background: '#13131a', borderBottom: '1px solid #2a2a35', padding: '12px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <Link to="/" style={{ fontWeight: 700, fontSize: 18, color: '#f0c040', letterSpacing: 1 }}>
        🏆 The Game Awards
      </Link>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        {isAdmin && (
          <Link to="/admin" style={{ fontSize: 13, color: '#aaa' }}>Admin</Link>
        )}
        <span style={{ fontSize: 13, color: '#888' }}>{user?.email}</span>
        <button className="btn-secondary" style={{ padding: '6px 12px' }} onClick={handleLogout}>Sair</button>
      </div>
    </header>
  );
}
