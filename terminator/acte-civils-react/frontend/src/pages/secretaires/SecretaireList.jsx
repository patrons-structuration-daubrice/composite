import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';

export default function SecretaireList() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'administrateur';
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api.get('/secretaires')
      .then(({ data }) => setRows(data.data))
      .catch(() => setError('Erreur lors du chargement des secrétaires.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer cette secrétaire ?')) return;
    await api.delete(`/secretaires/${id}`);
    load();
  };

  const columns = [
    { key: 'nom', label: 'Nom' },
    { key: 'prenom', label: 'Prénom' },
    { key: 'email', label: 'Email' },
    { key: 'telephone', label: 'Téléphone' },
    { key: 'sous_centre_nom', label: 'Sous-centre' },
  ];

  if (isAdmin) {
    columns.push({
      key: 'action', label: 'Action',
      render: (r) => (
        <div className="flex gap-8">
          <Link to={`/secretaires/${r.idSEC}/modifier`} className="icon-btn" title="Modifier">✏️</Link>
          <button className="icon-btn danger" title="Supprimer" onClick={() => handleDelete(r.idSEC)}>🗑️</button>
        </div>
      ),
    });
  }

  return (
    <Layout title="Secrétaires">
      <div className="card">
        <div className="card-header">
          <h3>🗂️ Secrétaires</h3>
          {isAdmin && <Link to="/secretaires/nouveau" className="btn btn-accent btn-sm">➕ Ajouter une secrétaire</Link>}
        </div>
        <div className="card-body">
          {error && <div className="alert alert-error">{error}</div>}
          {loading ? <div className="loading-box">Chargement…</div> : (
            <DataTable columns={columns} rows={rows} searchKeys={['nom', 'prenom', 'email']} />
          )}
        </div>
      </div>
    </Layout>
  );
}
