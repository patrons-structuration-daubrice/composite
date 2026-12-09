import { useEffect, useRef, useState } from 'react';
import api from '../api/axios';

// Combobox de recherche d'un sous-centre.
//  - mode="public" : utilise GET /api/sous-centres/search (aucune auth requise,
//    utilisé sur l'écran de connexion, cherche parmi TOUS les sous-centres).
//  - mode="mine" : utilise GET /api/sous-centres (authentifié, uniquement les
//    sous-centres de l'administrateur connecté — pour les formulaires officier/secrétaire).
export default function SousCentreSearch({ value, onChange, mode = 'public', placeholder = 'Rechercher un sous-centre…' }) {
  const [query, setQuery] = useState(value?.nom || '');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [allOptions, setAllOptions] = useState(null); // pour mode="mine"
  const boxRef = useRef(null);

  useEffect(() => {
    if (mode !== 'mine') return;
    api.get('/sous-centres').then((res) => setAllOptions(res.data.data)).catch(() => setAllOptions([]));
  }, [mode]);

  useEffect(() => {
    setQuery(value?.nom || '');
  }, [value]);

  useEffect(() => {
    function handleClickOutside(e) {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (mode === 'mine') {
      if (!allOptions) return;
      const q = query.toLowerCase();
      setResults(allOptions.filter((sc) => sc.nom.toLowerCase().includes(q)));
      return;
    }
    const timer = setTimeout(() => {
      api
        .get('/sous-centres/search', { params: { q: query } })
        .then((res) => setResults(res.data.data))
        .catch(() => setResults([]));
    }, 250);
    return () => clearTimeout(timer);
  }, [query, mode, allOptions]);

  const select = (sc) => {
    onChange(sc);
    setQuery(sc.nom);
    setOpen(false);
  };

  return (
    <div className="sc-search" ref={boxRef} style={{ position: 'relative' }}>
      <input
        type="text"
        value={query}
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
          if (value) onChange(null);
        }}
      />
      {open && results.length > 0 && (
        <div className="dropdown-panel sc-search-panel">
          {results.map((sc) => (
            <div key={sc.id} className="sc-search-item" onClick={() => select(sc)}>
              <strong>{sc.nom}</strong>
              <span>{sc.arrondissement}, {sc.departement}, {sc.region}</span>
            </div>
          ))}
        </div>
      )}
      {open && query.length > 0 && results.length === 0 && (
        <div className="dropdown-panel sc-search-panel">
          <div className="sc-search-empty">Aucun sous-centre trouvé.</div>
        </div>
      )}
    </div>
  );
}
