import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';
import StatutBadge from '../../components/StatutBadge';

export default function DivorceList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/divorces')
      .then(({ data }) => setRows(data.data))
      .catch(() => setError('Erreur lors du chargement du registre.'))
      .finally(() => setLoading(false));
  }, []);

  const columns = [
    { key: 'id', label: 'Numéro' },
    { key: 'nom_epoux', label: 'Époux', render: (r) => `${r.prenom_epoux} ${r.nom_epoux}` },
    { key: 'nom_epouse', label: 'Épouse', render: (r) => `${r.prenom_epouse} ${r.nom_epouse}` },
    { key: 'date_jugement', label: 'Date du jugement' },
    { key: 'statut', label: 'Statut', render: (r) => <StatutBadge statut={r.statut} /> },
    { key: 'action', label: 'Action', render: (r) => <Link to={`/divorces/${r.id_auto}`} className="icon-btn">👁️ Détails</Link> },
  ];

  return (
    <Layout title="Registre des divorces">
      <div className="card">
        <div className="card-header">
          <h3>📄 Actes de divorce</h3>
          <Link to="/divorces/nouveau" className="btn btn-accent btn-sm">➕ Nouvelle déclaration</Link>
        </div>
        <div className="card-body">
          {error && <div className="alert alert-error">{error}</div>}
          {loading ? <div className="loading-box">Chargement…</div> : (
            <DataTable columns={columns} rows={rows} searchKeys={['id', 'nom_epoux', 'nom_epouse']} />
          )}
        </div>
      </div>
    </Layout>
  );
}
