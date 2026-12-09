import { useState } from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const linkClass = ({ isActive }) => (isActive ? 'active' : '');

// Sections en accordéon. `roles` restreint la section entière ; chaque lien
// peut en plus avoir son propre `roles` pour n'afficher que ce qui est
// pertinent selon le rôle connecté (ex : une secrétaire ne voit pas
// "AJOUTER" dans la section Secrétaires, réservée à l'admin).
const SECTIONS = [
  {
    key: 'sousCentres',
    title: 'Sous-centres',
    icon: '🏢',
    roles: ['administrateur'],
    links: [
      { to: '/sous-centres/nouveau', label: 'CRÉER', icon: '➕' },
      { to: '/sous-centres', label: 'LISTE', icon: '📖' },
    ],
  },
  {
    key: 'officier',
    title: 'Officiers',
    icon: '🧑\u200d💼',
    roles: ['administrateur'],
    links: [
      { to: '/officiers/nouveau', label: 'AJOUTER', icon: '➕' },
      { to: '/officiers', label: 'REGISTRE', icon: '📖' },
    ],
  },
  {
    key: 'secretaire',
    title: 'Secrétaires',
    icon: '🗂️',
    roles: ['administrateur', 'officier'],
    links: [
      { to: '/secretaires/nouveau', label: 'AJOUTER', icon: '➕', roles: ['administrateur'] },
      { to: '/secretaires', label: 'REGISTRE', icon: '📖' },
    ],
  },
  {
    key: 'naissance',
    title: 'Acte de naissance',
    icon: '👶',
    links: [
      { to: '/naissances/nouveau', label: 'DECLARER', icon: '➕' },
      { to: '/naissances', label: 'REGISTRE', icon: '📖' },
    ],
  },
  {
    key: 'mariage',
    title: 'Mariage',
    icon: '💍',
    links: [
      { to: '/mariages/nouveau', label: 'DECLARER', icon: '➕' },
      { to: '/mariages', label: 'REGISTRE', icon: '📖' },
    ],
  },
  {
    key: 'divorce',
    title: 'Divorce',
    icon: '⚖️',
    links: [
      { to: '/divorces/nouveau', label: 'DECLARER', icon: '➕' },
      { to: '/divorces', label: 'REGISTRE', icon: '📖' },
    ],
  },
  {
    key: 'deces',
    title: 'Décès',
    icon: '🕊️',
    links: [
      { to: '/deces/nouveau', label: 'DECLARER', icon: '➕' },
      { to: '/deces', label: 'REGISTRE', icon: '📖' },
    ],
  },
];

export default function Sidebar({ open }) {
  const { user } = useAuth();
  const role = user?.role;

  const [openKeys, setOpenKeys] = useState({});
  const toggleSection = (key) => setOpenKeys((prev) => ({ ...prev, [key]: !prev[key] }));

  const visibleSections = SECTIONS
    .filter((s) => !s.roles || s.roles.includes(role))
    .map((s) => ({ ...s, links: s.links.filter((l) => !l.roles || l.roles.includes(role)) }))
    .filter((s) => s.links.length > 0);

  return (
    <aside className={`sidebar ${open ? 'open' : ''}`}>
      <div className="sidebar-brand">
        <a href="/" className="logo">
          <img
            src="../public/image.png"
            alt="Logo"
            style={{
              height: '70%',
              width: '70%',
              margin: '5%',
              border: '5px solid rgb(233, 233, 233)',
              borderRadius: '10px',
              backgroundColor: 'white',
            }}
          />
        </a>
      </div>
      <div style={{ marginTop: '30px' }}></div>
      <ul className="sidebar-nav">
        <li><NavLink to="/dashboard" className={linkClass}>🏠 ACCEUIL</NavLink></li>
        <li><NavLink to="/souche" className={linkClass}>📚 SOUCHE</NavLink></li>
        {(role === 'administrateur' || role === 'officier') && (
          <li><NavLink to="/journal" className={linkClass}>🕵️ TRAÇABILITÉ</NavLink></li>
        )}
        {role === 'administrateur' && (
          <li><NavLink to="/profil" className={linkClass}>👤 MON PROFIL</NavLink></li>
        )}
        <hr className="sidebar-divider" />

        {visibleSections.map((section, idx) => {
          const isOpen = !!openKeys[section.key];
          return (
            <li key={section.key} className="accordion-item">
              <button
                type="button"
                className={`accordion-toggle ${isOpen ? 'open' : ''}`}
                onClick={() => toggleSection(section.key)}
              >
                <span>{section.icon} {section.title}</span>
                <span className="accordion-chevron">▾</span>
              </button>

              <div className={`accordion-panel ${isOpen ? 'open' : ''}`}>
                <div className="accordion-inner">
                  <h6 className="accordion-header">voulez vous :</h6>
                  {section.links.map((link) => (
                    <NavLink key={link.to} to={link.to} className={linkClass}>
                      {link.icon} {link.label}
                    </NavLink>
                  ))}
                </div>
              </div>

              {idx < visibleSections.length - 1 && <hr className="sidebar-divider" />}
            </li>
          );
        })}

        <hr className="sidebar-divider" />
        <div style={{ marginTop: '40%' }}></div>
        <li>
          <div className="sidebar-alert-box">
            <p>
              <strong>Attention</strong> ⚠️
              <br />
              Ce site est dédié à un usage strictement professionnel.
              <br />
              Pour plus d'informations,
            </p>
            <a className="btn btn-sm btn-accent btn-block" href="mailto:tchoffo.jovic@gmail.com">
              contactez nous !
            </a>
          </div>
        </li>
      </ul>
    </aside>
  );
}
