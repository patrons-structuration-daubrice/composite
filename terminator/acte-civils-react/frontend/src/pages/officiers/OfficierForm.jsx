import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/axios';
import Layout from '../../components/Layout';
import SousCentreSearch from '../../components/SousCentreSearch';

const initial = {
  nom: '', prenom: '', telephone: '', profil: '', email: '', adresse: '', password: '',
};

export default function OfficierForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const [form, setForm] = useState(initial);
  const [sousCentre, setSousCentre] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    if (isEdit) {
      api.get(`/officiers/${id}`).then(({ data }) => {
        setForm({ ...initial, ...data.data, password: '' });
        if (data.data.sous_centre_id) {
          setSousCentre({ id: data.data.sous_centre_id, nom: data.data.centre || 'Sous-centre actuel' });
        }
      });
    }
  }, [id, isEdit]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');

    if (!sousCentre) {
      setError('Veuillez sélectionner le sous-centre auquel affecter cet officier.');
      return;
    }

    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v ?? ''));
      fd.append('sous_centre_id', sousCentre.id);
      if (photo) fd.append('photo', photo);

      if (isEdit) {
        await api.put(`/officiers/${id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        setSuccess('Officier mis à jour avec succès.');
      } else {
        await api.post('/officiers', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        setSuccess('Officier créé avec succès.');
      }
      setTimeout(() => navigate('/officiers'), 1000);
    } catch (err) {
      setError(err.response?.data?.message || "Erreur lors de l'enregistrement.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Layout title={isEdit ? "Modifier l'officier" : 'Nouvel officier'}>
      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-section">
          <h4>🧑‍💼 Informations personnelles</h4>
          <div className="form-grid">
            <div className="form-group"><label>Nom</label><input name="nom" value={form.nom} onChange={handleChange} required /></div>
            <div className="form-group"><label>Prénom</label><input name="prenom" value={form.prenom} onChange={handleChange} required /></div>
            <div className="form-group"><label>Téléphone</label><input name="telephone" value={form.telephone} onChange={handleChange} /></div>
            <div className="form-group"><label>Email</label><input type="email" name="email" value={form.email} onChange={handleChange} required /></div>
            <div className="form-group"><label>Profil / Fonction</label><input name="profil" value={form.profil} onChange={handleChange} /></div>
            <div className="form-group"><label>Adresse</label><input name="adresse" value={form.adresse} onChange={handleChange} /></div>
            <div className="form-group"><label>Photo</label><input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files[0])} /></div>
          </div>
        </div>

        <div className="form-section">
          <h4>🏢 Sous-centre d'affectation</h4>
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: -6 }}>
            La localisation (région, département, arrondissement) et le centre de rattachement seront
            automatiquement repris du sous-centre sélectionné.
          </p>
          <div className="form-group">
            <SousCentreSearch value={sousCentre} onChange={setSousCentre} mode="mine" placeholder="Rechercher un de vos sous-centres…" />
          </div>
        </div>

        <div className="form-section">
          <h4>🔐 Accès</h4>
          <div className="form-grid">
            <div className="form-group">
              <label>{isEdit ? 'Nouveau mot de passe (laisser vide pour ne pas changer)' : 'Mot de passe'}</label>
              <input type="password" name="password" value={form.password} onChange={handleChange} required={!isEdit} />
            </div>
          </div>
        </div>

        <div className="form-actions">
          <button type="button" className="btn btn-outline" onClick={() => navigate('/officiers')}>Annuler</button>
          <button type="submit" className="btn btn-success" disabled={loading}>{loading ? 'Enregistrement…' : 'Enregistrer'}</button>
        </div>
      </form>
    </Layout>
  );
}
