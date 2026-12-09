import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import Layout from '../../components/Layout';

const initial = { nom: '', region: '', departement: '', arrondissement: '' };

export default function SousCentreForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const { user } = useAuth();
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (isEdit) {
      api.get(`/sous-centres/${id}`).then(({ data }) => setForm({ ...initial, ...data.data }));
    }
  }, [id, isEdit]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    setLoading(true);
    try {
      if (isEdit) {
        await api.put(`/sous-centres/${id}`, form);
        setSuccess('Sous-centre mis à jour avec succès.');
      } else {
        await api.post('/sous-centres', form);
        setSuccess('Sous-centre créé avec succès.');
      }
      setTimeout(() => navigate('/sous-centres'), 1000);
    } catch (err) {
      setError(err.response?.data?.message || "Erreur lors de l'enregistrement.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout title={isEdit ? 'Modifier le sous-centre' : 'Nouveau sous-centre'}>
      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {!user?.centre && !isEdit && (
        <div className="alert alert-info">
          Votre centre d'état civil de rattachement n'est pas encore renseigné. Il sera utilisé automatiquement
          comme centre de rattachement de ce sous-centre — pensez à le renseigner depuis <a href="/profil">Mon profil</a> si besoin.
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="form-section">
          <h4>🏢 Informations du sous-centre</h4>
          <div className="form-grid">
            <div className="form-group"><label>Nom du sous-centre</label><input name="nom" value={form.nom} onChange={handleChange} required /></div>
            <div className="form-group"><label>Région</label><input name="region" value={form.region} onChange={handleChange} required /></div>
            <div className="form-group"><label>Département</label><input name="departement" value={form.departement} onChange={handleChange} required /></div>
            <div className="form-group"><label>Arrondissement</label><input name="arrondissement" value={form.arrondissement} onChange={handleChange} required /></div>
          </div>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Centre d'état civil de rattachement : <strong>{form.centre_rattachement || user?.centre || '—'}</strong> (automatique)
          </p>
        </div>

        <div className="form-actions">
          <button type="button" className="btn btn-outline" onClick={() => navigate('/sous-centres')}>Annuler</button>
          <button type="submit" className="btn btn-success" disabled={loading}>{loading ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      </form>
    </Layout>
  );
}
