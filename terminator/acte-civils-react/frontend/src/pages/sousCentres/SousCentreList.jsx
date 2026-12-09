import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import Layout from '../../components/Layout';

export default function SousCentreList() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = () => {
    setLoading(true);
    api.get('/sous-centres')
      .then(({ data }) => setRows(data.data))
      .catch(() => setError('Erreur lors du chargement des sous-centres.'))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleDelete = async (id) => {
    if (!window.confirm('Supprimer ce sous-centre ?')) return;
    try {
      await api.delete(`/sous-centres/${id}`);
      load();
    } catch (err) {
      alert(err.response?.data?.message || 'Erreur lors de la suppression.');
    }
  };

  return (
    <Layout title="Sous-centres d'état civil">
      <div className="card">
        <div className="card-header">
          <h3>🏢 Sous-centres d'état civil</h3>
          <Link to="/sous-centres/nouveau" className="btn btn-accent btn-sm">➕ Créer un sous-centre</Link>
        </div>
        <div className="card-body">
          {error && <div className="alert alert-error">{error}</div>}
          {loading ? (
            <div className="loading-box">Chargement…</div>
          ) : rows.length === 0 ? (
            <div className="alert alert-info">
              Aucun sous-centre pour le moment. Créez-en un pour pouvoir y affecter des officiers et des secrétaires.
            </div>
          ) : (
            <div className="card-grid">
              {rows.map((sc) => (
                <div key={sc.id} className="info-card">
                  <h4>🏢 {sc.nom}</h4>
                  <p>{sc.arrondissement}, {sc.departement}</p>
                  <p>{sc.region}</p>
                  <p>Rattaché à : {sc.centre_rattachement || '—'}</p>
                  <div className="info-card-stats">
                    <span>🧑‍💼 {sc.nb_officiers} officier{sc.nb_officiers > 1 ? 's' : ''}</span>
                    <span>🗂️ {sc.nb_secretaires} secrétaire{sc.nb_secretaires > 1 ? 's' : ''}</span>
                  </div>
                  <div className="info-card-actions">
                    <Link to={`/sous-centres/${sc.id}/modifier`} className="btn btn-outline btn-sm">✏️ Modifier</Link>
                    <button className="btn btn-danger btn-sm" onClick={() => handleDelete(sc.id)}>🗑️ Supprimer</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Layout>
  );
}
