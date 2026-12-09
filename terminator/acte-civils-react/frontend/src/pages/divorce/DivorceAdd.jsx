import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/axios';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';

const initial = {
  numero_jugement: '', tribunal: '', date_jugement: '', date_mariage_initial: '',
  prenom_epoux: '', nom_epoux: '', profession_epoux: '',
  prenom_epouse: '', nom_epouse: '', profession_epouse: '',
  motif: '', garde_enfants: '',
  type_declaration: 'Normale',
};

export default function DivorceAdd() {
  const { user } = useAuth();
  const { id } = useParams(); // présent en mode modification (/divorces/:id/modifier)
  const isEdit = Boolean(id);
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingActe, setLoadingActe] = useState(isEdit);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/divorces/${id}`)
      .then(({ data }) => {
        const acte = data.data;
        const dateFields = ['date_jugement', 'date_mariage_initial'];
        dateFields.forEach((f) => { if (acte[f]) acte[f] = String(acte[f]).slice(0, 10); });
        setForm({ ...initial, ...acte });
      })
      .catch(() => setError("Impossible de charger l'acte à modifier."))
      .finally(() => setLoadingActe(false));
  }, [id, isEdit]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    setLoading(true);
    try {
      if (isEdit) {
        await api.put(`/divorces/${id}`, form);
        setSuccess('Acte de divorce mis à jour avec succès.');
        setTimeout(() => navigate(`/divorces/${id}`), 1000);
      } else {
        const { data } = await api.post('/divorces', form);
        const responsable = [data.officier_etat_civil, data.secretaire_etat_civil].filter(Boolean).join(' — secrétaire : ');
        setSuccess(`Déclaration enregistrée avec succès. N° : ${data.id}${responsable ? ` (enregistré par : ${responsable})` : ''}`);
        setTimeout(() => navigate(`/divorces/${data.id_auto}`), 1200);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Erreur lors de l'enregistrement.");
    } finally {
      setLoading(false);
    }
  };

  if (loadingActe) {
    return <Layout title="Acte de divorce"><div className="loading-box">Chargement…</div></Layout>;
  }

  return (
    <Layout title={isEdit ? "Modifier l'acte de divorce" : "Déclaration d'acte de divorce"}>
      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      {user && !isEdit && (
        <div className="alert alert-info" style={{ fontSize: '0.9rem' }}>
          📍 Cet acte sera automatiquement enregistré sous : <strong>{user.centre || '—'}</strong>
          {' '}({user.arrondissement || '—'}, {user.departement || '—'}, {user.region || '—'}) — d'après votre compte connecté.
          <br />
          {user.role === 'secretaire' ? (
            <>🗂️ Enregistré par vous (<strong>{user.prenom} {user.nom}</strong>) — en attente de validation par un officier de votre sous-centre.</>
          ) : (
            <>🧑‍💼 Officier d'état civil : <strong>{user.prenom} {user.nom}</strong> (déclaration auto-validée)</>
          )}
        </div>
      )}

      <form onSubmit={handleSubmit}>
        <div className="form-section">
          <h4>⚖️ Informations du jugement</h4>
          <div className="form-grid">
            <div className="form-group"><label>N° de jugement</label><input name="numero_jugement" value={form.numero_jugement} onChange={handleChange} required /></div>
            <div className="form-group"><label>Tribunal</label><input name="tribunal" value={form.tribunal} onChange={handleChange} required /></div>
            <div className="form-group"><label>Date du jugement</label><input type="date" name="date_jugement" value={form.date_jugement} onChange={handleChange} required /></div>
            <div className="form-group"><label>Date du mariage initial</label><input type="date" name="date_mariage_initial" value={form.date_mariage_initial} onChange={handleChange} required /></div>
          </div>
        </div>

        <div className="form-section">
          <h4>🤵 Époux</h4>
          <div className="form-grid">
            <div className="form-group"><label>Prénom</label><input name="prenom_epoux" value={form.prenom_epoux} onChange={handleChange} required /></div>
            <div className="form-group"><label>Nom</label><input name="nom_epoux" value={form.nom_epoux} onChange={handleChange} required /></div>
            <div className="form-group"><label>Profession</label><input name="profession_epoux" value={form.profession_epoux} onChange={handleChange} required /></div>
          </div>
        </div>

        <div className="form-section">
          <h4>👰 Épouse</h4>
          <div className="form-grid">
            <div className="form-group"><label>Prénom</label><input name="prenom_epouse" value={form.prenom_epouse} onChange={handleChange} required /></div>
            <div className="form-group"><label>Nom</label><input name="nom_epouse" value={form.nom_epouse} onChange={handleChange} required /></div>
            <div className="form-group"><label>Profession</label><input name="profession_epouse" value={form.profession_epouse} onChange={handleChange} required /></div>
          </div>
        </div>

        <div className="form-section">
          <h4>📝 Détails complémentaires</h4>
          <div className="form-grid">
            <div className="form-group"><label>Motif</label><input name="motif" value={form.motif} onChange={handleChange} /></div>
            <div className="form-group"><label>Garde des enfants</label><input name="garde_enfants" value={form.garde_enfants} onChange={handleChange} /></div>
          </div>
        </div>

        <div className="form-section">
          <h4>📋 Enregistrement</h4>
          <div className="form-grid">
            <div className="form-group">
              <label>Officier d'état civil</label>
              <input type="text" value={isEdit ? (form.officier_etat_civil || '—') : (user?.role === 'secretaire' ? 'À renseigner à la validation' : `${user?.prenom || ''} ${user?.nom || ''}`.trim())} disabled />
            </div>
            <div className="form-group">
              <label>Secrétaire d'état civil</label>
              <input type="text" value={isEdit ? (form.secretaire_etat_civil || '—') : (user?.role === 'secretaire' ? `${user.prenom} ${user.nom}` : '—')} disabled />
            </div>
            <div className="form-group">
              <label>Date d'enregistrement</label>
              <input type="text" value={isEdit ? form.date_enregistrement : "Définie automatiquement à la date du jour"} disabled />
            </div>
            <div className="form-group">
              <label>Type de déclaration</label>
              <select name="type_declaration" value={form.type_declaration} onChange={handleChange}>
                <option value="Normale">Normale</option>
                <option value="Urgente">Urgente</option>
              </select>
            </div>
          </div>
        </div>

        <div className="form-actions">
          <button type="button" className="btn btn-outline" onClick={() => navigate(isEdit ? `/divorces/${id}` : '/divorces')}>Annuler</button>
          <button type="submit" className="btn btn-success" disabled={loading}>
            {loading ? 'Enregistrement…' : isEdit ? 'Enregistrer les modifications' : 'Enregistrer la déclaration'}
          </button>
        </div>
      </form>
    </Layout>
  );
}
