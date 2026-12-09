import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/axios';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import ScanActeModal from '../../components/ScanActeModal';
import ScanCniModal from '../../components/ScanCniModal';
import { firstNamesOf } from '../../utils/cniBack';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace('/api', '');

const initial = {
  numero_mariage: '', lieu_mariage: '', type_mariage: 'Civil', date_mariage: '',
  regime_matrimonial: 'Communauté des biens', systeme_matrimonial: 'Monogamie', montant_dot: '',

  prenom_epoux: '', nom_epoux: '', profession_epoux: '', date_naissance_epoux: '', lieu_naissance_epoux: '',
  prenom_pere_epoux: '', prenom_mere_epoux: '', residence_epoux: '',
  nationalite_epoux: '', document_reference_epoux: '', chef_famille_epoux: '', temoin_epoux: '',

  prenom_epouse: '', nom_epouse: '', profession_epouse: '', date_naissance_epouse: '', lieu_naissance_epouse: '',
  prenom_pere_epouse: '', prenom_mere_epouse: '', residence_epouse: '',
  nationalite_epouse: '', document_reference_epouse: '', chef_famille_epouse: '', temoin_epouse: '',

  type_declaration: 'Normale',
  centre_etat_civil: '', centre_rattachement: '', lieu_signature: '', date_signature: '', date_mariage_lettres: '',
};

export default function MariageAdd() {
  const { user } = useAuth();
  const { id } = useParams(); // présent en mode modification (/mariages/:id/modifier)
  const isEdit = Boolean(id);
  const [form, setForm] = useState(initial);
  const [photo, setPhoto] = useState(null);
  const [existingPhoto, setExistingPhoto] = useState(null);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingActe, setLoadingActe] = useState(isEdit);
  const navigate = useNavigate();

  useEffect(() => {
    if (!isEdit) return;
    api.get(`/mariages/${id}`)
      .then(({ data }) => {
        const acte = data.data;
        const dateFields = ['date_mariage', 'date_naissance_epoux', 'date_naissance_epouse', 'date_signature'];
        dateFields.forEach((f) => {
          if (acte[f]) acte[f] = String(acte[f]).slice(0, 10);
        });
        setForm({ ...initial, ...acte, montant_dot: acte.montant_dot ?? '' });
        setExistingPhoto(acte.photo_maries || null);
      })
      .catch(() => setError("Impossible de charger l'acte à modifier."))
      .finally(() => setLoadingActe(false));
  }, [id, isEdit]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // Scan de l'acte de naissance de l'époux/l'épouse : pré-remplit non
  // seulement son identité, mais aussi les prénoms de ses parents
  // (déjà connus sur son propre acte de naissance).
  const [scanTarget, setScanTarget] = useState(null); // null | 'epoux' | 'epouse'
  const SCAN_LABELS = { epoux: "l'époux", epouse: "l'épouse" };

  const [scanCniTarget, setScanCniTarget] = useState(null); // null | 'epoux' | 'epouse'
  const NATIONALITY_LABELS = { CMR: 'Camerounaise' };

  const applyCniScan = (fields) => {
    const suffix = scanCniTarget;
    setForm((f) => ({
      ...f,
      [`prenom_${suffix}`]: fields.givenNames || f[`prenom_${suffix}`],
      [`nom_${suffix}`]: fields.surname || f[`nom_${suffix}`],
      [`date_naissance_${suffix}`]: fields.birthDate || f[`date_naissance_${suffix}`],
      [`nationalite_${suffix}`]: (NATIONALITY_LABELS[fields.nationality] || fields.nationality) || f[`nationalite_${suffix}`],
      [`document_reference_${suffix}`]: fields.printedCardNumber || fields.cardNumber || fields.documentNumber || f[`document_reference_${suffix}`],
      [`lieu_naissance_${suffix}`]: fields.birthPlace || f[`lieu_naissance_${suffix}`],
      [`profession_${suffix}`]: fields.profession || f[`profession_${suffix}`],
      // Sur la CNI, les parents sont écrits "NOM PRENOM" : on ne garde que le(s) prénom(s)
      [`prenom_pere_${suffix}`]: fields.fatherName ? firstNamesOf(fields.fatherName) : f[`prenom_pere_${suffix}`],
      [`prenom_mere_${suffix}`]: fields.motherName ? firstNamesOf(fields.motherName) : f[`prenom_mere_${suffix}`],
    }));
  };

  const applyScan = (data) => {
    const suffix = scanTarget === 'epoux' ? 'epoux' : 'epouse';
    setForm((f) => ({
      ...f,
      [`prenom_${suffix}`]: data.prenom || f[`prenom_${suffix}`],
      [`nom_${suffix}`]: data.nom || f[`nom_${suffix}`],
      [`date_naissance_${suffix}`]: data.date_naissance ? String(data.date_naissance).slice(0, 10) : f[`date_naissance_${suffix}`],
      [`lieu_naissance_${suffix}`]: data.lieu_naissance || f[`lieu_naissance_${suffix}`],
      [`prenom_pere_${suffix}`]: data.prenom_pere || f[`prenom_pere_${suffix}`],
      [`prenom_mere_${suffix}`]: data.prenom_mere || f[`prenom_mere_${suffix}`],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(''); setSuccess('');
    setLoading(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v ?? ''));
      if (photo) fd.append('photo', photo);

      if (isEdit) {
        await api.put(`/mariages/${id}`, fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        setSuccess('Acte de mariage mis à jour avec succès.');
        setTimeout(() => navigate(`/mariages/${id}`), 1000);
      } else {
        const { data } = await api.post('/mariages', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
        const responsable = [data.officier_etat_civil, data.secretaire_etat_civil].filter(Boolean).join(' — secrétaire : ');
        setSuccess(`Déclaration enregistrée avec succès. N° : ${data.id}${responsable ? ` (enregistré par : ${responsable})` : ''}`);
        setTimeout(() => navigate(`/mariages/${data.id_auto}`), 1200);
      }
    } catch (err) {
      setError(err.response?.data?.message || "Erreur lors de l'enregistrement.");
    } finally {
      setLoading(false);
    }
  };

  if (loadingActe) {
    return <Layout title="Acte de mariage"><div className="loading-box">Chargement…</div></Layout>;
  }

  return (
    <Layout title={isEdit ? "Modifier l'acte de mariage" : "Déclaration d'acte de mariage"}>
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
          <h4>💍 Informations du mariage</h4>
          <div className="form-grid">
            <div className="form-group"><label>N° de mariage</label><input name="numero_mariage" value={form.numero_mariage} onChange={handleChange} /></div>
            <div className="form-group"><label>Lieu du mariage</label><input name="lieu_mariage" value={form.lieu_mariage} onChange={handleChange} required /></div>
            <div className="form-group">
              <label>Type de mariage</label>
              <select name="type_mariage" value={form.type_mariage} onChange={handleChange}>
                <option value="Civil">Civil</option>
                <option value="Autre">Autre</option>
              </select>
            </div>
            <div className="form-group"><label>Date du mariage</label><input type="date" name="date_mariage" value={form.date_mariage} onChange={handleChange} required /></div>
            <div className="form-group"><label>Régime matrimonial</label><input name="regime_matrimonial" value={form.regime_matrimonial} onChange={handleChange} required /></div>
            <div className="form-group">
              <label>Système matrimonial</label>
              <select name="systeme_matrimonial" value={form.systeme_matrimonial} onChange={handleChange}>
                <option value="Monogamie">Monogamie</option>
                <option value="Polygamie">Polygamie</option>
              </select>
            </div>
            <div className="form-group"><label>Montant de la dot (FCFA)</label><input type="number" name="montant_dot" value={form.montant_dot} onChange={handleChange} /></div>
            <div className="form-group">
              <label>Photo des mariés</label>
              <input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files[0])} />
              {existingPhoto && !photo && (
                <div style={{ marginTop: 6 }}>
                  <img src={`${API_ORIGIN}${existingPhoto}`} alt="Photo actuelle" style={{ width: 80, borderRadius: 6 }} />
                  <div style={{ fontSize: '0.8rem', color: '#666' }}>Photo actuelle — choisissez un fichier pour la remplacer.</div>
                </div>
              )}
            </div>
          </div>
        </div>

        <div className="form-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4>🤵 Époux</h4>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setScanTarget('epoux')}>📷 Scanner son acte de naissance</button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setScanCniTarget('epoux')}>🪪 Scanner sa CNI</button>
            </div>
          </div>
          <div className="form-grid">
            <div className="form-group"><label>Prénom</label><input name="prenom_epoux" value={form.prenom_epoux} onChange={handleChange} required /></div>
            <div className="form-group"><label>Nom</label><input name="nom_epoux" value={form.nom_epoux} onChange={handleChange} required /></div>
            <div className="form-group"><label>Profession</label><input name="profession_epoux" value={form.profession_epoux} onChange={handleChange} required /></div>
            <div className="form-group"><label>Date de naissance</label><input type="date" name="date_naissance_epoux" value={form.date_naissance_epoux} onChange={handleChange} required /></div>
            <div className="form-group"><label>Lieu de naissance</label><input name="lieu_naissance_epoux" value={form.lieu_naissance_epoux} onChange={handleChange} required /></div>
            <div className="form-group"><label>Prénom du père</label><input name="prenom_pere_epoux" value={form.prenom_pere_epoux} onChange={handleChange} required /></div>
            <div className="form-group"><label>Prénom de la mère</label><input name="prenom_mere_epoux" value={form.prenom_mere_epoux} onChange={handleChange} required /></div>
            <div className="form-group"><label>Résidence</label><input name="residence_epoux" value={form.residence_epoux} onChange={handleChange} required /></div>
            <div className="form-group"><label>Nationalité</label><input name="nationalite_epoux" value={form.nationalite_epoux} onChange={handleChange} placeholder="Camerounaise" /></div>
            <div className="form-group"><label>N° CNI / document de référence</label><input name="document_reference_epoux" value={form.document_reference_epoux} onChange={handleChange} placeholder="CNI N°-…" /></div>
            <div className="form-group"><label>Chef de famille</label><input name="chef_famille_epoux" value={form.chef_famille_epoux} onChange={handleChange} /></div>
            <div className="form-group"><label>Témoin de l'époux</label><input name="temoin_epoux" value={form.temoin_epoux} onChange={handleChange} /></div>
          </div>
        </div>

        <div className="form-section">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h4>👰 Épouse</h4>
            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setScanTarget('epouse')}>📷 Scanner son acte de naissance</button>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setScanCniTarget('epouse')}>🪪 Scanner sa CNI</button>
            </div>
          </div>
          <div className="form-grid">
            <div className="form-group"><label>Prénom</label><input name="prenom_epouse" value={form.prenom_epouse} onChange={handleChange} required /></div>
            <div className="form-group"><label>Nom</label><input name="nom_epouse" value={form.nom_epouse} onChange={handleChange} required /></div>
            <div className="form-group"><label>Profession</label><input name="profession_epouse" value={form.profession_epouse} onChange={handleChange} required /></div>
            <div className="form-group"><label>Date de naissance</label><input type="date" name="date_naissance_epouse" value={form.date_naissance_epouse} onChange={handleChange} required /></div>
            <div className="form-group"><label>Lieu de naissance</label><input name="lieu_naissance_epouse" value={form.lieu_naissance_epouse} onChange={handleChange} required /></div>
            <div className="form-group"><label>Prénom du père</label><input name="prenom_pere_epouse" value={form.prenom_pere_epouse} onChange={handleChange} required /></div>
            <div className="form-group"><label>Prénom de la mère</label><input name="prenom_mere_epouse" value={form.prenom_mere_epouse} onChange={handleChange} required /></div>
            <div className="form-group"><label>Résidence</label><input name="residence_epouse" value={form.residence_epouse} onChange={handleChange} required /></div>
            <div className="form-group"><label>Nationalité</label><input name="nationalite_epouse" value={form.nationalite_epouse} onChange={handleChange} placeholder="Camerounaise" /></div>
            <div className="form-group"><label>N° CNI / document de référence</label><input name="document_reference_epouse" value={form.document_reference_epouse} onChange={handleChange} placeholder="CNI N°-…" /></div>
            <div className="form-group"><label>Chef de famille</label><input name="chef_famille_epouse" value={form.chef_famille_epouse} onChange={handleChange} /></div>
            <div className="form-group"><label>Témoin de l'épouse</label><input name="temoin_epouse" value={form.temoin_epouse} onChange={handleChange} /></div>
          </div>
        </div>

        <div className="form-section">
          <h4>🖋️ Centre & signatures</h4>
          <div className="form-grid">
            <div className="form-group"><label>Centre d'état civil</label><input name="centre_etat_civil" value={form.centre_etat_civil} onChange={handleChange} /></div>
            <div className="form-group"><label>Centre de rattachement</label><input name="centre_rattachement" value={form.centre_rattachement} onChange={handleChange} /></div>
            <div className="form-group"><label>Lieu de signature</label><input name="lieu_signature" value={form.lieu_signature} onChange={handleChange} /></div>
            <div className="form-group"><label>Date de signature</label><input type="date" name="date_signature" value={form.date_signature || ''} onChange={handleChange} /></div>
            <div className="form-group"><label>Date du mariage (en lettres)</label><input name="date_mariage_lettres" value={form.date_mariage_lettres} onChange={handleChange} placeholder="ex : six août deux mille vingt-six" /></div>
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
          <button type="button" className="btn btn-outline" onClick={() => navigate(isEdit ? `/mariages/${id}` : '/mariages')}>Annuler</button>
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
          label={scanCniTarget === 'epoux' ? "l'époux" : "l'épouse"}
          onApply={applyCniScan}
          onClose={() => setScanCniTarget(null)}
        />
      )}
    </Layout>
  );
}
