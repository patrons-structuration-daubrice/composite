import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/axios';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import ScanActeModal from '../../components/ScanActeModal';
import ScanCniModal from '../../components/ScanCniModal';

const initial = {
  prenom_enfant: '', nom_enfant: '', date_naissance: '', heure_naissance: '', lieu_naissance: '',
  sexe_enfant: 'Masculin', cabinet_naissance: '',
  prenom_pere: '', nom_pere: '', cni_pere: '', profession_pere: '', date_naissance_pere: '',
  lieu_naissance_pere: '', domicile_pere: '', nationalite_pere: '',
  prenom_mere: '', nom_mere: '', cni_mere: '', profession_mere: '', date_naissance_mere: '',
  lieu_naissance_mere: '', domicile_mere: '', nationalite_mere: '',
  prenom_temoin1: '', nom_temoin1: '', profession_temoin1: '', adresse_temoin1: '',
  prenom_temoin2: '', nom_temoin2: '', profession_temoin2: '', adresse_temoin2: '',
  date_enregistrement: '', type_declaration: 'Normale',
};

export default function NaissanceAdd() {
  const { user } = useAuth();
  const { id } = useParams(); // présent en mode modification (/naissances/:id/modifier)
  const isEdit = Boolean(id);
  const [form, setForm] = useState(initial);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingActe, setLoadingActe] = useState(isEdit);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/naissances/${id}`)
      .then(({ data }) => {
        const acte = data.data;
        const dateFields = ['date_naissance', 'date_naissance_pere', 'date_naissance_mere'];
        dateFields.forEach((f) => { if (acte[f]) acte[f] = String(acte[f]).slice(0, 10); });
        setForm({ ...initial, ...acte });
      })
      .catch(() => setError("Impossible de charger l'acte à modifier."))
      .finally(() => setLoadingActe(false));
  }, [id, isEdit]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // Scan d'un acte existant (QR code, avec secours OCR) pour pré-remplir
  // automatiquement le père, la mère ou un témoin. `target` détermine sur
  // quels champs du formulaire appliquer les informations retrouvées.
  const [scanTarget, setScanTarget] = useState(null); // null | 'pere' | 'mere' | 'temoin1' | 'temoin2'

  const SCAN_LABELS = { pere: 'le père', mere: 'la mère', temoin1: 'le témoin 1', temoin2: 'le témoin 2' };

  // Scan CNI (Cas 2) — uniquement pour père/mère (les seuls à avoir un
  // champ CNI dans ce formulaire). Voir frontend/src/utils/mrz.js.
  const [scanCniTarget, setScanCniTarget] = useState(null); // null | 'pere' | 'mere'
  const NATIONALITY_LABELS = { CMR: 'Camerounaise' };

  const applyCniScan = (fields) => {
    const suffix = scanCniTarget; // 'pere' | 'mere'
    setForm((f) => ({
      ...f,
      [`prenom_${suffix}`]: fields.givenNames || f[`prenom_${suffix}`],
      [`nom_${suffix}`]: fields.surname || f[`nom_${suffix}`],
      [`date_naissance_${suffix}`]: fields.birthDate || f[`date_naissance_${suffix}`],
      [`nationalite_${suffix}`]: (NATIONALITY_LABELS[fields.nationality] || fields.nationality) || f[`nationalite_${suffix}`],
      [`cni_${suffix}`]: fields.printedCardNumber || fields.cardNumber || fields.documentNumber || f[`cni_${suffix}`],
      [`lieu_naissance_${suffix}`]: fields.birthPlace || f[`lieu_naissance_${suffix}`],
      [`profession_${suffix}`]: fields.profession || f[`profession_${suffix}`],
    }));
  };

  const applyScan = (data) => {
    if (scanTarget === 'pere') {
      setForm((f) => ({
        ...f,
        prenom_pere: data.prenom || f.prenom_pere,
        nom_pere: data.nom || f.nom_pere,
        date_naissance_pere: data.date_naissance ? String(data.date_naissance).slice(0, 10) : f.date_naissance_pere,
        lieu_naissance_pere: data.lieu_naissance || f.lieu_naissance_pere,
      }));
    } else if (scanTarget === 'mere') {
      setForm((f) => ({
        ...f,
        prenom_mere: data.prenom || f.prenom_mere,
        nom_mere: data.nom || f.nom_mere,
        date_naissance_mere: data.date_naissance ? String(data.date_naissance).slice(0, 10) : f.date_naissance_mere,
        lieu_naissance_mere: data.lieu_naissance || f.lieu_naissance_mere,
      }));
    } else if (scanTarget === 'temoin1') {
      setForm((f) => ({ ...f, prenom_temoin1: data.prenom || f.prenom_temoin1, nom_temoin1: data.nom || f.nom_temoin1 }));
    } else if (scanTarget === 'temoin2') {
      setForm((f) => ({ ...f, prenom_temoin2: data.prenom || f.prenom_temoin2, nom_temoin2: data.nom || f.nom_temoin2 }));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    setLoading(true);
    try {
      if (isEdit) {
        await api.put(`/naissances/${id}`, form);
        setSuccess('Acte de naissance mis à jour avec succès.');
        setTimeout(() => navigate(`/naissances/${id}`), 1000);
      } else {
        const { data } = await api.post('/naissances', form);
        const responsable = [data.officier_etat_civil, data.secretaire_etat_civil].filter(Boolean).join(' — secrétaire : ');
        setSuccess(`Déclaration enregistrée avec succès. N° de bulletin : ${data.id}${responsable ? ` (enregistré par : ${responsable})` : ''}`);
        setTimeout(() => navigate(`/naissances/${data.id_auto}`), 1200);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Erreur lors de l'enregistrement.");
    } finally {
      setLoading(false);
    }
  };

  if (loadingActe) {
    return <Layout title="Acte de naissance"><div className="loading-box">Chargement…</div></Layout>;
  }

  return (
    <Layout title={isEdit ? "Modifier l'acte de naissance" : "Déclaration d'acte de naissance"}>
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
          <h4>👶 Informations sur l'enfant</h4>
          <div className="form-grid">
            <div className="form-group"><label>Prénom</label><input name="prenom_enfant" value={form.prenom_enfant} onChange={handleChange} required /></div>
            <div className="form-group"><label>Nom</label><input name="nom_enfant" value={form.nom_enfant} onChange={handleChange} required /></div>
            <div className="form-group"><label>Date de naissance</label><input type="date" name="date_naissance" value={form.date_naissance} onChange={handleChange} required /></div>
            <div className="form-group"><label>Heure de naissance</label><input type="time" name="heure_naissance" value={form.heure_naissance} onChange={handleChange} required /></div>
            <div className="form-group"><label>Lieu de naissance</label><input name="lieu_naissance" value={form.lieu_naissance} onChange={handleChange} required /></div>
            <div className="form-group">
              <label>Sexe</label>
              <select name="sexe_enfant" value={form.sexe_enfant} onChange={handleChange}>
                <option value="Masculin">Masculin</option>
                <option value="Féminin">Féminin</option>
              </select>
            </div>
            <div className="form-group"><label>Cabinet / Centre de naissance</label><input name="cabinet_naissance" value={form.cabinet_naissance} onChange={handleChange} placeholder="Naissance N° :... du cabinet/centre/hôpital..." required /></div>
          </div>
        </div>

        <div className="form-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4>👨 Renseignements sur le père</h4>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setScanTarget('pere')}>📷 Scanner un acte existant</button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setScanCniTarget('pere')}>🪪 Scanner sa CNI</button>
            </div>
          </div>
          <div className="form-grid">
            <div className="form-group"><label>Prénom</label><input name="prenom_pere" value={form.prenom_pere} onChange={handleChange} required /></div>
            <div className="form-group"><label>Nom</label><input name="nom_pere" value={form.nom_pere} onChange={handleChange} required /></div>
            <div className="form-group"><label>CNI</label><input name="cni_pere" value={form.cni_pere} onChange={handleChange} required /></div>
            <div className="form-group"><label>Profession</label><input name="profession_pere" value={form.profession_pere} onChange={handleChange} required /></div>
            <div className="form-group"><label>Date de naissance</label><input type="date" name="date_naissance_pere" value={form.date_naissance_pere} onChange={handleChange} required /></div>
            <div className="form-group"><label>Lieu de naissance</label><input name="lieu_naissance_pere" value={form.lieu_naissance_pere} onChange={handleChange} required /></div>
            <div className="form-group"><label>Domicile</label><input name="domicile_pere" value={form.domicile_pere} onChange={handleChange} required /></div>
            <div className="form-group"><label>Nationalité</label><input name="nationalite_pere" value={form.nationalite_pere} onChange={handleChange} required /></div>
          </div>
        </div>

        <div className="form-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4>👩 Renseignements sur la mère</h4>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setScanTarget('mere')}>📷 Scanner un acte existant</button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setScanCniTarget('mere')}>🪪 Scanner sa CNI</button>
            </div>
          </div>
          <div className="form-grid">
            <div className="form-group"><label>Prénom</label><input name="prenom_mere" value={form.prenom_mere} onChange={handleChange} required /></div>
            <div className="form-group"><label>Nom</label><input name="nom_mere" value={form.nom_mere} onChange={handleChange} required /></div>
            <div className="form-group"><label>CNI</label><input name="cni_mere" value={form.cni_mere} onChange={handleChange} required /></div>
            <div className="form-group"><label>Profession</label><input name="profession_mere" value={form.profession_mere} onChange={handleChange} required /></div>
            <div className="form-group"><label>Date de naissance</label><input type="date" name="date_naissance_mere" value={form.date_naissance_mere} onChange={handleChange} required /></div>
            <div className="form-group"><label>Lieu de naissance</label><input name="lieu_naissance_mere" value={form.lieu_naissance_mere} onChange={handleChange} required /></div>
            <div className="form-group"><label>Domicile</label><input name="domicile_mere" value={form.domicile_mere} onChange={handleChange} required /></div>
            <div className="form-group"><label>Nationalité</label><input name="nationalite_mere" value={form.nationalite_mere} onChange={handleChange} required /></div>
          </div>
        </div>

        <div className="form-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4>🧑‍🤝‍🧑 Témoins</h4>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setScanTarget('temoin1')}>📷 Scanner témoin 1</button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setScanTarget('temoin2')}>📷 Scanner témoin 2</button>
            </div>
          </div>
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
                <option value="Autre">Autre</option>
              </select>
            </div>
          </div>
        </div>

        <div className="form-actions">
          <button type="button" className="btn btn-outline" onClick={() => navigate(isEdit ? `/naissances/${id}` : '/naissances')}>Annuler</button>
          <button type="submit" className="btn btn-success" disabled={loading}>
            {loading ? 'Enregistrement…' : isEdit ? 'Enregistrer les modifications' : 'Enregistrer la déclaration'}
          </button>
        </div>
      </form>

      {scanTarget && (
        <ScanActeModal
          label={SCAN_LABELS[scanTarget]}
          onApply={applyScan}
          onClose={() => setScanTarget(null)}
        />
      )}

      {scanCniTarget && (
        <ScanCniModal
          label={scanCniTarget === 'pere' ? 'le père' : 'la mère'}
          onApply={applyCniScan}
          onClose={() => setScanCniTarget(null)}
        />
      )}
    </Layout>
  );
}
