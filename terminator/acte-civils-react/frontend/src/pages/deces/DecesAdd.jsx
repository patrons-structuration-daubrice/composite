import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/axios';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';

const initial = {
  prenom_defunt: '', nom_defunt: '', date_naissance_defunt: '', lieu_naissance_defunt: '',
  date_deces: '', lieu_deces: '', sexe_defunt: 'Masculin',
  situation_matrimoniale: '', profession_defunt: '', domicile_defunt: '',
  nom_pere_defunt: '', nom_mere_defunt: '',
  prenom_proche: '', nom_proche: '', relation: '', adresse_proche: '', telephone_proche: '', profession_proche: '',
  prenom_temoin1: '', nom_temoin1: '', profession_temoin1: '', adresse_temoin1: '',
  prenom_temoin2: '', nom_temoin2: '', profession_temoin2: '', adresse_temoin2: '',
  type_declaration: 'Normale',
};

export default function DecesAdd() {
  const { user } = useAuth();
  const { id } = useParams(); // présent seulement en mode modification (/deces/:id/modifier)
  const isEdit = Boolean(id);
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingActe, setLoadingActe] = useState(isEdit);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/deces/${id}`)
      .then(({ data }) => {
        const acte = data.data;
        const dateFields = ['date_naissance_defunt', 'date_deces'];
        dateFields.forEach((f) => {
          if (acte[f]) acte[f] = String(acte[f]).slice(0, 10);
        });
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
        await api.put(`/deces/${id}`, form);
        setSuccess('Acte de décès mis à jour avec succès.');
        setTimeout(() => navigate(`/deces/${id}`), 1000);
      } else {
        const { data } = await api.post('/deces', form);
        const responsable = [data.officier_etat_civil, data.secretaire_etat_civil].filter(Boolean).join(' — secrétaire : ');
        setSuccess(`Déclaration enregistrée avec succès. N° : ${data.id}${responsable ? ` (enregistré par : ${responsable})` : ''}`);
        setTimeout(() => navigate(`/deces/${data.id_auto}`), 1200);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Erreur lors de l'enregistrement.");
    } finally {
      setLoading(false);
    }
  };

  if (loadingActe) {
    return <Layout title="Acte de décès"><div className="loading-box">Chargement…</div></Layout>;
  }

  return (
    <Layout title={isEdit ? "Modifier l'acte de décès" : "Déclaration d'acte de décès"}>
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
          <h4>🕊️ Informations sur le défunt</h4>
          <div className="form-grid">
            <div className="form-group"><label>Prénom</label><input name="prenom_defunt" value={form.prenom_defunt} onChange={handleChange} required /></div>
            <div className="form-group"><label>Nom</label><input name="nom_defunt" value={form.nom_defunt} onChange={handleChange} required /></div>
            <div className="form-group"><label>Date de naissance</label><input type="date" name="date_naissance_defunt" value={form.date_naissance_defunt} onChange={handleChange} required /></div>
            <div className="form-group"><label>Lieu de naissance</label><input name="lieu_naissance_defunt" value={form.lieu_naissance_defunt} onChange={handleChange} placeholder="Ville / village de naissance" /></div>
            <div className="form-group"><label>Date du décès</label><input type="date" name="date_deces" value={form.date_deces} onChange={handleChange} required /></div>
            <div className="form-group"><label>Lieu du décès</label><input name="lieu_deces" value={form.lieu_deces} onChange={handleChange} required /></div>
            <div className="form-group">
              <label>Sexe</label>
              <select name="sexe_defunt" value={form.sexe_defunt} onChange={handleChange}>
                <option value="Masculin">Masculin</option>
                <option value="Féminin">Féminin</option>
              </select>
            </div>
            <div className="form-group">
              <label>Situation matrimoniale</label>
              <select name="situation_matrimoniale" value={form.situation_matrimoniale} onChange={handleChange}>
                <option value="">—</option>
                <option value="Célibataire">Célibataire</option>
                <option value="Marié(e)">Marié(e)</option>
                <option value="Veuf(ve)">Veuf(ve)</option>
                <option value="Divorcé(e)">Divorcé(e)</option>
              </select>
            </div>
            <div className="form-group"><label>Profession</label><input name="profession_defunt" value={form.profession_defunt} onChange={handleChange} /></div>
            <div className="form-group"><label>Domicile</label><input name="domicile_defunt" value={form.domicile_defunt} onChange={handleChange} /></div>
            <div className="form-group"><label>Nom du père</label><input name="nom_pere_defunt" value={form.nom_pere_defunt} onChange={handleChange} /></div>
            <div className="form-group"><label>Nom de la mère</label><input name="nom_mere_defunt" value={form.nom_mere_defunt} onChange={handleChange} /></div>
          </div>
        </div>

        <div className="form-section">
          <h4>👥 Proche à contacter</h4>
          <div className="form-grid">
            <div className="form-group"><label>Prénom</label><input name="prenom_proche" value={form.prenom_proche} onChange={handleChange} required /></div>
            <div className="form-group"><label>Nom</label><input name="nom_proche" value={form.nom_proche} onChange={handleChange} required /></div>
            <div className="form-group"><label>Lien de parenté</label><input name="relation" value={form.relation} onChange={handleChange} required /></div>
            <div className="form-group"><label>Adresse</label><input name="adresse_proche" value={form.adresse_proche} onChange={handleChange} required /></div>
            <div className="form-group"><label>Téléphone</label><input name="telephone_proche" value={form.telephone_proche} onChange={handleChange} required /></div>
            <div className="form-group"><label>Profession</label><input name="profession_proche" value={form.profession_proche} onChange={handleChange} required /></div>
          </div>
        </div>

        <div className="form-section">
          <h4>🧑‍🤝‍🧑 Témoins</h4>
          <div className="form-grid">
            <div className="form-group"><label>Témoin 1 — Prénom</label><input name="prenom_temoin1" value={form.prenom_temoin1} onChange={handleChange} required /></div>
            <div className="form-group"><label>Témoin 1 — Nom</label><input name="nom_temoin1" value={form.nom_temoin1} onChange={handleChange} required /></div>
            <div className="form-group"><label>Témoin 1 — Profession</label><input name="profession_temoin1" value={form.profession_temoin1} onChange={handleChange} required /></div>
            <div className="form-group"><label>Témoin 1 — Adresse</label><input name="adresse_temoin1" value={form.adresse_temoin1} onChange={handleChange} required /></div>
            <div className="form-group"><label>Témoin 2 — Prénom</label><input name="prenom_temoin2" value={form.prenom_temoin2} onChange={handleChange} /></div>
            <div className="form-group"><label>Témoin 2 — Nom</label><input name="nom_temoin2" value={form.nom_temoin2} onChange={handleChange} /></div>
            <div className="form-group"><label>Témoin 2 — Profession</label><input name="profession_temoin2" value={form.profession_temoin2} onChange={handleChange} /></div>
            <div className="form-group"><label>Témoin 2 — Adresse</label><input name="adresse_temoin2" value={form.adresse_temoin2} onChange={handleChange} /></div>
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
          <button type="button" className="btn btn-outline" onClick={() => navigate(isEdit ? `/deces/${id}` : '/deces')}>Annuler</button>
          <button type="submit" className="btn btn-success" disabled={loading}>
            {loading ? 'Enregistrement…' : isEdit ? 'Enregistrer les modifications' : 'Enregistrer la déclaration'}
          </button>
        </div>
      </form>
    </Layout>
  );
}
