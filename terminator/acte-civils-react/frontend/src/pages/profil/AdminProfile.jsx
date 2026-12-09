import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import api from '../../api/axios';
import Layout from '../../components/Layout';

export default function AdminProfile() {
  const { user, refresh } = useAuth();
  const [form, setForm] = useState({ nom: '', prenom: '', telephone: '', email: '' });
  const [centreForm, setCentreForm] = useState({ centre: '', departement: '', arrondissement: '', region: '' });
  const [photo, setPhoto] = useState(null);
  const [msg, setMsg] = useState({ type: '', text: '' });
  const [centreMsg, setCentreMsg] = useState({ type: '', text: '' });
  const [loading, setLoading] = useState(false);
  const [centreLoading, setCentreLoading] = useState(false);

  useEffect(() => {
    if (user) {
      setForm({ nom: user.nom || '', prenom: user.prenom || '', telephone: user.telephone || '', email: user.email || '' });
      setCentreForm({
        centre: user.centre || '', departement: user.departement || '',
        arrondissement: user.arrondissement || '', region: user.region || '',
      });
    }
  }, [user]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg({ type: '', text: '' });
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v ?? ''));
      if (photo) fd.append('photo', photo);
      await api.put('/auth/profile', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      await refresh();
      setMsg({ type: 'success', text: 'Profil mis à jour avec succès.' });
    } catch (err) {
      setMsg({ type: 'error', text: err.response?.data?.message || 'Erreur lors de la mise à jour.' });
    } finally {
      setLoading(false);
    }
  };

  const handleCentreSubmit = async (e) => {
    e.preventDefault();
    setCentreMsg({ type: '', text: '' });
    setCentreLoading(true);
    try {
      await api.put('/auth/centre', centreForm);
      await refresh();
      setCentreMsg({ type: 'success', text: 'Centre de rattachement mis à jour.' });
    } catch (err) {
      setCentreMsg({ type: 'error', text: err.response?.data?.message || 'Erreur lors de la mise à jour.' });
    } finally {
      setCentreLoading(false);
    }
  };

  return (
    <Layout title="Mon profil">
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-header"><h3>👤 Informations personnelles</h3></div>
        <div className="card-body">
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: -6 }}>
            Le mot de passe ne peut pas être modifié depuis cet écran.
          </p>
          {msg.text && <div className={`alert ${msg.type === 'error' ? 'alert-error' : 'alert-success'}`}>{msg.text}</div>}
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-group"><label>Nom</label><input value={form.nom} onChange={(e) => setForm({ ...form, nom: e.target.value })} required /></div>
              <div className="form-group"><label>Prénom</label><input value={form.prenom} onChange={(e) => setForm({ ...form, prenom: e.target.value })} required /></div>
              <div className="form-group"><label>Téléphone</label><input value={form.telephone} onChange={(e) => setForm({ ...form, telephone: e.target.value })} /></div>
              <div className="form-group"><label>Email</label><input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
              <div className="form-group"><label>Photo</label><input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files[0])} /></div>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-success" disabled={loading}>{loading ? 'Enregistrement…' : 'Enregistrer'}</button>
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header"><h3>📍 Centre d'état civil de rattachement</h3></div>
        <div className="card-body">
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: -6 }}>
            Ce centre est automatiquement utilisé comme "centre de rattachement" de tout nouveau sous-centre que vous créez.
          </p>
          {centreMsg.text && <div className={`alert ${centreMsg.type === 'error' ? 'alert-error' : 'alert-success'}`}>{centreMsg.text}</div>}
          <form onSubmit={handleCentreSubmit}>
            <div className="form-grid">
              <div className="form-group"><label>Centre</label><input value={centreForm.centre} onChange={(e) => setCentreForm({ ...centreForm, centre: e.target.value })} required /></div>
              <div className="form-group"><label>Région</label><input value={centreForm.region} onChange={(e) => setCentreForm({ ...centreForm, region: e.target.value })} required /></div>
              <div className="form-group"><label>Département</label><input value={centreForm.departement} onChange={(e) => setCentreForm({ ...centreForm, departement: e.target.value })} required /></div>
              <div className="form-group"><label>Arrondissement</label><input value={centreForm.arrondissement} onChange={(e) => setCentreForm({ ...centreForm, arrondissement: e.target.value })} required /></div>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-success" disabled={centreLoading}>{centreLoading ? 'Enregistrement…' : 'Enregistrer'}</button>
            </div>
          </form>
        </div>
      </div>
    </Layout>
  );
}
