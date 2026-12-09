import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';
import StatutBadge from '../../components/StatutBadge';

export default function NaissanceList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api.get('/naissances')
      .then(({ data }) => setRows(data.data))
      .catch(() => setError('Erreur lors du chargement du registre.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const columns = [
    { key: 'id', label: 'Numéro' },
    { key: 'nom_enfant', label: 'Nom' },
    { key: 'prenom_enfant', label: 'Prénom' },
    { key: 'sexe_enfant', label: 'Sexe', render: (r) => <span className={`badge ${r.sexe_enfant === 'Masculin' ? 'badge-blue' : 'badge-pink'}`}>{r.sexe_enfant}</span> },
    { key: 'date_naissance', label: 'Date de naissance' },
    { key: 'statut', label: 'Statut', render: (r) => <StatutBadge statut={r.statut} /> },
    {
      key: 'action', label: 'Action',
      render: (r) => <Link to={`/naissances/${r.id_auto}`} className="icon-btn" title="Voir">👁️ Détails</Link>,
    },
  ];

  return (
    <Layout title="Registre des naissances">
      <div className="card">
        <div className="card-header">
          <h3>👶 Actes de naissance</h3>
          <Link to="/naissances/nouveau" className="btn btn-accent btn-sm">➕ Nouvelle déclaration</Link>
        </div>
        <div className="card-body">
          {error && <div className="alert alert-error">{error}</div>}
          {loading ? <div className="loading-box">Chargement…</div> : (
            <DataTable columns={columns} rows={rows} searchKeys={['id', 'nom_enfant', 'prenom_enfant']} />
          )}
        </div>
      </div>
    </Layout>
  );
}
