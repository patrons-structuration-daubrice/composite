import { useEffect, useState } from 'react';
import api from '../../api/axios';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';

const ACTION_LABELS = {
  creation: 'Création',
  modification: 'Modification',
  suppression: 'Suppression',
  validation: 'Validation',
  rejet: 'Rejet',
  impression: 'Impression',
  connexion: 'Connexion',
};

const ACTION_BADGES = {
  creation: 'badge-blue',
  modification: 'badge-blue',
  suppression: 'badge-red',
  validation: 'badge-green',
  rejet: 'badge-red',
  impression: 'badge-pink',
  connexion: 'badge-blue',
};

const TYPE_LABELS = {
  naissance: 'Naissance',
  mariage: 'Mariage',
  deces: 'Décès',
  divorce: 'Divorce',
};

export default function JournalList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api.get('/journal')
      .then(({ data }) => setRows(data.data))
      .catch(() => setError('Erreur lors du chargement du journal d\'activité.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const columns = [
    {
      key: 'created_at', label: 'Date',
      render: (r) => new Date(r.created_at.replace(' ', 'T')).toLocaleString('fr-FR'),
    },
    { key: 'auteur_nom', label: 'Auteur', render: (r) => `${r.auteur_nom} (${r.auteur_type})` },
    {
      key: 'action', label: 'Opération',
      render: (r) => <span className={`badge ${ACTION_BADGES[r.action] || 'badge-blue'}`}>{ACTION_LABELS[r.action] || r.action}</span>,
    },
    { key: 'type_acte', label: "Type d'acte", render: (r) => TYPE_LABELS[r.type_acte] || '—' },
    { key: 'acte_id', label: 'N° acte', render: (r) => r.acte_id || '—' },
    { key: 'details', label: 'Détails' },
  ];

  return (
    <Layout title="Traçabilité des opérations">
      <div className="card">
        <div className="card-header">
          <h3>🕵️ Journal d'activité</h3>
        </div>
        <div className="card-body">
          {error && <div className="alert alert-error">{error}</div>}
          {loading ? <div className="loading-box">Chargement…</div> : (
            <DataTable columns={columns} rows={rows} searchKeys={['auteur_nom', 'action', 'acte_id', 'details']} />
          )}
        </div>
      </div>
    </Layout>
  );
}
