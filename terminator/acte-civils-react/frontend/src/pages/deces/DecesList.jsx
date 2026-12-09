import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';
import StatutBadge from '../../components/StatutBadge';

export default function DecesList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/deces')
      .then(({ data }) => setRows(data.data))
      .catch(() => setError('Erreur lors du chargement du registre.'))
      .finally(() => setLoading(false));
  }, []);

  const columns = [
    { key: 'id', label: 'Numéro' },
    { key: 'nom_defunt', label: 'Nom' },
    { key: 'prenom_defunt', label: 'Prénom' },
    { key: 'sexe_defunt', label: 'Sexe' },
    { key: 'date_deces', label: 'Date du décès' },
    { key: 'statut', label: 'Statut', render: (r) => <StatutBadge statut={r.statut} /> },
    { key: 'action', label: 'Action', render: (r) => <Link to={`/deces/${r.id_auto}`} className="icon-btn">👁️ Détails</Link> },
  ];

  return (
    <Layout title="Registre des décès">
      <div className="card">
        <div className="card-header">
          <h3>🕊️ Actes de décès</h3>
          <Link to="/deces/nouveau" className="btn btn-accent btn-sm">➕ Nouvelle déclaration</Link>
        </div>
        <div className="card-body">
          {error && <div className="alert alert-error">{error}</div>}
          {loading ? <div className="loading-box">Chargement…</div> : (
            <DataTable columns={columns} rows={rows} searchKeys={['id', 'nom_defunt', 'prenom_defunt']} />
          )}
        </div>
      </div>
    </Layout>
  );
}
