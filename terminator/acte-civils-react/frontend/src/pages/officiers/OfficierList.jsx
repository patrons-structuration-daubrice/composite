import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import Layout from '../../components/Layout';
import DataTable from '../../components/DataTable';

export default function OfficierList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api.get('/officiers')
      .then(({ data }) => setRows(data.data))
      .catch(() => setError('Erreur lors du chargement des officiers.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer cet officier ?')) return;
    await api.delete(`/officiers/${id}`);
    load();
  };

  const columns = [
    { key: 'nom', label: 'Nom' },
    { key: 'prenom', label: 'Prénom' },
    { key: 'email', label: 'Email' },
    { key: 'centre', label: 'Centre' },
    { key: 'profil', label: 'Profil' },
    {
      key: 'sous_centre', label: 'Sous-centre',
      render: (r) => r.sous_centre_nom || <span style={{ color: '#999' }}>— non affecté</span>,
    },
    {
      key: 'action', label: 'Action',
      render: (r) => (
        <div className="flex gap-8">
          <Link to={`/officiers/${r.idOFF}/modifier`} className="icon-btn" title="Modifier">✏️</Link>
          <button className="icon-btn danger" title="Supprimer" onClick={() => handleDelete(r.idOFF)}>🗑️</button>
        </div>
      ),
    },
  ];

  return (
    <Layout title="Officiers d'état civil">
      <div className="card">
        <div className="card-header">
          <h3>🧑‍💼 Officiers d'état civil</h3>
          <Link to="/officiers/nouveau" className="btn btn-accent btn-sm">➕ Ajouter un officier</Link>
        </div>
        <div className="card-body">
          {error && <div className="alert alert-error">{error}</div>}
          {loading ? <div className="loading-box">Chargement…</div> : (
            <DataTable columns={columns} rows={rows} searchKeys={['nom', 'prenom', 'email', 'centre']} />
          )}
        </div>
      </div>
    </Layout>
  );
}
