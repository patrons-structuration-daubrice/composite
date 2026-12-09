import { useEffect, useState } from 'react';
import api from '../api/axios';
import Layout from '../components/Layout';
import DataTable from '../components/DataTable';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace('/api', '');

const TYPE_LABELS = {
  naissance: '👶 Naissance',
  mariage: '💍 Mariage',
  deces: '🕊️ Décès',
  divorce: '📄 Divorce',
};

export default function Souche() {
  const [entries, setEntries] = useState([]);
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  const load = (type = '') => {
    setLoading(true);
    api.get('/souche', { params: type ? { type } : {} })
      .then(({ data }) => setEntries(data.data))
      .catch(() => setError("Impossible de charger la souche."))
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  const handleFilter = (type) => {
    setFilter(type);
    load(type);
  };

  return (
    <Layout title="📚 Souche — Actes archivés">
      <p style={{ color: '#666', marginBottom: 16 }}>
        Chaque acte imprimé via le bouton « Imprimer l'acte » est automatiquement
        conservé ici, avec la date d'impression et l'auteur.
      </p>

      <div className="form-actions" style={{ justifyContent: 'flex-start', marginBottom: 16, gap: 8 }}>
        <button className={`btn btn-sm ${filter === '' ? 'btn-success' : 'btn-outline'}`} onClick={() => handleFilter('')}>Tous</button>
        {Object.entries(TYPE_LABELS).map(([key, label]) => (
          <button
            key={key}
            className={`btn btn-sm ${filter === key ? 'btn-success' : 'btn-outline'}`}
            onClick={() => handleFilter(key)}
          >
            {label}
          </button>
        ))}
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {loading && <div className="loading-box">Chargement…</div>}

      {!loading && entries.length === 0 && !error && (
        <p>Aucun acte archivé pour le moment. Les archives apparaîtront ici dès qu'un acte sera imprimé.</p>
      )}

      {!loading && entries.length > 0 && (
        <DataTable
          columns={[
            { key: 'type_acte', label: 'Type', render: (r) => TYPE_LABELS[r.type_acte] || r.type_acte },
            { key: 'acte_id', label: "N° d'acte" },
            { key: 'imprime_par', label: 'Imprimé par', render: (r) => r.imprime_par || '—' },
            { key: 'created_at', label: "Date d'archivage", render: (r) => new Date(r.created_at).toLocaleString('fr-FR') },
            {
              key: 'action',
              label: '',
              render: (r) => (
                <a className="icon-btn" href={`${API_ORIGIN}${r.chemin_fichier}`} target="_blank" rel="noreferrer">
                  📄 Ouvrir le PDF
                </a>
              ),
            },
          ]}
          rows={entries}
          searchKeys={['acte_id', 'imprime_par']}
        />
      )}
    </Layout>
  );
}
