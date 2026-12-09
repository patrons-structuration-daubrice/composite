import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import NotificationBell from './NotificationBell';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace('/api', '');

export default function Topbar({ title, onToggleSidebar }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [searchOpen, setSearchOpen] = useState(false);
  const [quickOpen, setQuickOpen] = useState(false);
  const [userOpen, setUserOpen] = useState(false);
  const [confirmLogout, setConfirmLogout] = useState(false);

  const searchRef = useRef(null);
  const quickRef = useRef(null);
  const userRef = useRef(null);

  // Ferme les dropdowns au clic à l'extérieur (remplace data-bs-toggle="dropdown")
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) setSearchOpen(false);
      if (quickRef.current && !quickRef.current.contains(e.target)) setQuickOpen(false);
      if (userRef.current && !userRef.current.contains(e.target)) setUserOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const initials = user ? `${user.prenom?.[0] || ''}${user.nom?.[0] || ''}`.toUpperCase() : '';

  return (
    <header className="topbar">
      <div className="flex gap-12" style={{ alignItems: 'center' }}>
        <button className="icon-btn topbar-burger" onClick={onToggleSidebar} aria-label="menu">☰</button>
        <div className="topbar-title">{title}</div>
      </div>

      <nav className="topbar-nav">
        {/* Recherche (visible uniquement sur mobile, comme dans l'original d-flex d-lg-none) */}
        <div className="topbar-icon-wrap mobile-only" ref={searchRef}>
          <button className="topbar-icon-btn" onClick={() => setSearchOpen((o) => !o)} aria-label="Rechercher">
            🔍
          </button>
          {searchOpen && (
            <div className="dropdown-panel dropdown-search-panel">
              <input type="text" className="search-input" placeholder="Rechercher..." autoFocus />
            </div>
          )}
        </div>

        {/* Notifications (officier : nouveaux actes en attente ; secrétaire : validation/rejet) */}
        {(user?.role === 'officier' || user?.role === 'secretaire') && <NotificationBell />}

        {/* Actions rapides */}
        <div className="topbar-icon-wrap" ref={quickRef}>
          <button className="topbar-icon-btn" onClick={() => setQuickOpen((o) => !o)} aria-label="Actions rapides">
            🗂️
          </button>
          {quickOpen && (
            <div className="dropdown-panel dropdown-quick-panel">
              <div className="quick-header">
                <span className="quick-title">Actions rapides</span>
                <span className="quick-subtitle">consulter</span>
              </div>
              <div className="quick-grid">
                <a className="quick-item" href="#" onClick={(e) => e.preventDefault()}>
                  <div className="quick-avatar bg-danger">📅</div>
                  <span>Calendrier</span>
                </a>
                <a className="quick-item" href="#" onClick={(e) => e.preventDefault()}>
                  <div className="quick-avatar bg-warning">🗺️</div>
                  <span>Maps</span>
                </a>
                <a className="quick-item" href="mailto:tchoffo.jovic@gmail.com">
                  <div className="quick-avatar bg-success">✉️</div>
                  <span>Emails</span>
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Profil utilisateur */}
        <div className="topbar-icon-wrap" ref={userRef}>
          <button className="topbar-user-trigger" onClick={() => setUserOpen((o) => !o)}>
            <span className="topbar-user-name">
              <span>{user?.nom}</span>
              <span>{user?.prenom}</span>
            </span>
            <div className="avatar">
              {user?.photo ? <img src={`${API_ORIGIN}${user.photo}`} alt="" /> : initials}
            </div>
          </button>

          {userOpen && (
            <div className="dropdown-panel dropdown-user-panel">
              <div className="user-box">
                <div className="avatar-lg">
                  {user?.photo ? <img src={`${API_ORIGIN}${user.photo}`} alt="" /> : initials}
                </div>
                <div className="u-text">
                  <span className="u-name">{user?.nom} {user?.prenom}</span>
                  <p>{user?.email}</p>
                  <p>{user?.telephone || '—'}</p>
                </div>
              </div>
              <div className="dropdown-divider" />
              <button
                className="dropdown-item-btn"
                onClick={() => { setUserOpen(false); setConfirmLogout(true); }}
              >
                🚪 Déconnexion
              </button>
            </div>
          )}
        </div>
      </nav>

      {confirmLogout && (
        <div className="modal-overlay" onClick={() => setConfirmLogout(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h5>Attention :</h5>
              <button className="modal-close" onClick={() => setConfirmLogout(false)}>×</button>
            </div>
            <div className="modal-body">
              souhaitez-vous vraiment quitter et mettre fin à la session ?
            </div>
            <div className="modal-footer">
              <button className="btn btn-outline" onClick={() => setConfirmLogout(false)}>non</button>
              <button className="btn btn-primary" onClick={handleLogout}>oui</button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
