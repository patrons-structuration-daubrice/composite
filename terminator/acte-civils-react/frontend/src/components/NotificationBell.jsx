import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';

// Récupère les notifications par sondage toutes les 10 secondes, pour un
// effet "temps réel" sans dépendance supplémentaire (WebSocket) : un
// officier voit ainsi rapidement les nouveaux actes envoyés par les
// secrétaires de son sous-centre, et une secrétaire voit la validation
// ou le rejet de ses actes par l'officier.
const POLL_INTERVAL = 10000;

function timeAgo(dateStr) {
  const diff = Math.floor((Date.now() - new Date(dateStr.replace(' ', 'T'))) / 1000);
  if (diff < 60) return "à l'instant";
  if (diff < 3600) return `il y a ${Math.floor(diff / 60)} min`;
  if (diff < 86400) return `il y a ${Math.floor(diff / 3600)} h`;
  return `il y a ${Math.floor(diff / 86400)} j`;
}

export default function NotificationBell() {
  const [items, setItems] = useState([]);
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);
  const boxRef = useRef(null);
  const navigate = useNavigate();

  const fetchCount = () => {
    api.get('/notifications/unread-count').then((res) => setCount(res.data.count)).catch(() => {});
  };

  const fetchList = () => {
    api.get('/notifications').then((res) => setItems(res.data.data)).catch(() => {});
  };

  useEffect(() => {
    fetchCount();
    const interval = setInterval(fetchCount, POLL_INTERVAL);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    function handleClickOutside(e) {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggle = () => {
    if (!open) fetchList();
    setOpen((o) => !o);
  };

  const openNotification = async (n) => {
    await api.put(`/notifications/${n.id}/read`).catch(() => {});
    setOpen(false);
    fetchCount();
    if (n.type_acte && n.acte_id) {
      const routes = { naissance: 'naissances', mariage: 'mariages', deces: 'deces', divorce: 'divorces' };
      navigate(`/${routes[n.type_acte]}/${n.acte_id}`);
    }
  };

  const markAllRead = async () => {
    await api.put('/notifications/read-all').catch(() => {});
    fetchList();
    fetchCount();
  };

  return (
    <div className="topbar-icon-wrap" ref={boxRef}>
      <button className="topbar-icon-btn notif-bell" onClick={toggle} aria-label="Notifications">
        🔔
        {count > 0 && <span className="notif-badge">{count > 9 ? '9+' : count}</span>}
      </button>
      {open && (
        <div className="dropdown-panel dropdown-notif-panel">
          <div className="quick-header">
            <span className="quick-title">Notifications</span>
            {items.length > 0 && (
              <button className="notif-mark-all" onClick={markAllRead}>tout marquer lu</button>
            )}
          </div>
          <div className="notif-list">
            {items.length === 0 && <div className="notif-empty">Aucune notification pour le moment.</div>}
            {items.map((n) => (
              <div key={n.id} className={`notif-item ${n.lu ? '' : 'unread'}`} onClick={() => openNotification(n)}>
                <strong>{n.titre}</strong>
                <p>{n.message}</p>
                <span className="notif-time">{timeAgo(n.created_at)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
