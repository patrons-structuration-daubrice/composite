import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axios';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import ApproveBox from '../../components/ApproveBox';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace('/api', '');

export default function MariageDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [acte, setActe] = useState(null);
  const [error, setError] = useState('');
  const [soucheMsg, setSoucheMsg] = useState('');

  const reload = useCallback(() => {
    api.get(`/mariages/${id}`)
      .then(({ data }) => setActe(data.data))
      .catch(() => setError('Acte introuvable.'));
  }, [id]);

  useEffect(() => { reload(); }, [reload]);

  const canPrint = user?.role === 'administrateur' || acte?.statut === 'validee';

  const handlePrint = async () => {
    try {
      const { data } = await api.get(`/souche/verifier/mariage/${id}`);
      if (!data.peutImprimer) {
        setSoucheMsg(`⛔ ${data.message}`);
        setTimeout(() => setSoucheMsg(''), 8000);
        return;
      }
    } catch (err) {
      setSoucheMsg(err.response?.data?.message || 'Erreur lors de la vérification avant impression.');
      setTimeout(() => setSoucheMsg(''), 8000);
      return;
    }

    const confirmed = window.confirm(
      "Confirmer l'impression de cet acte ? Une copie sera automatiquement archivée dans la souche."
    );
    if (!confirmed) return;
    window.open(`${API_ORIGIN}/api/mariages/${id}/acte/souche`, '_blank', 'noopener,noreferrer');
    setSoucheMsg("✅ Acte envoyé à l'impression et archivé dans la souche.");
    setTimeout(() => setSoucheMsg(''), 6000);
  };

  return (
    <Layout title="Détails de l'acte de mariage">
      <Link to="/mariages" className="btn btn-outline btn-sm mb-16">← Retour au registre</Link>
      {error && <div className="alert alert-error">{error}</div>}
      {!acte && !error && <div className="loading-box">Chargement…</div>}

      {acte && <ApproveBox acte={acte} apiPath={`/mariages/${acte.id_auto}`} onUpdated={reload} />}

      {acte && (
        <div className="card">
          <div className="card-header">
            <h3>💍 {acte.prenom_epoux} {acte.nom_epoux} &amp; {acte.prenom_epouse} {acte.nom_epouse}</h3>
            <span className="badge badge-blue">{acte.id}</span>
          </div>
          <div className="card-body">
            {soucheMsg && <div className={`alert ${soucheMsg.startsWith('⛔') ? 'alert-error' : 'alert-success'}`}>{soucheMsg}</div>}

            {acte.photo_maries && (
              <img src={`${API_ORIGIN}${acte.photo_maries}`} alt="Photo des mariés" style={{ width: 160, borderRadius: 8, marginBottom: 16 }} />
            )}

            <h4>Informations du mariage</h4>
            <div className="detail-grid">
              <div className="detail-item"><div className="k">N° de mariage</div><div className="v">{acte.numero_mariage || '—'}</div></div>
              <div className="detail-item"><div className="k">Lieu</div><div className="v">{acte.lieu_mariage}</div></div>
              <div className="detail-item"><div className="k">Type</div><div className="v">{acte.type_mariage}</div></div>
              <div className="detail-item"><div className="k">Date</div><div className="v">{acte.date_mariage}</div></div>
              <div className="detail-item"><div className="k">Régime matrimonial</div><div className="v">{acte.regime_matrimonial}</div></div>
              <div className="detail-item"><div className="k">Système matrimonial</div><div className="v">{acte.systeme_matrimonial || '—'}</div></div>
              <div className="detail-item"><div className="k">Dot</div><div className="v">{acte.montant_dot ? `${acte.montant_dot} FCFA` : '—'}</div></div>
            </div>

            <h4 style={{ marginTop: 20 }}>Époux</h4>
            <div className="detail-grid">
              <div className="detail-item"><div className="k">Profession</div><div className="v">{acte.profession_epoux}</div></div>
              <div className="detail-item"><div className="k">Né(e) le</div><div className="v">{acte.date_naissance_epoux} à {acte.lieu_naissance_epoux}</div></div>
              <div className="detail-item"><div className="k">Parents</div><div className="v">{acte.prenom_pere_epoux} &amp; {acte.prenom_mere_epoux}</div></div>
              <div className="detail-item"><div className="k">Résidence</div><div className="v">{acte.residence_epoux}</div></div>
              <div className="detail-item"><div className="k">Nationalité</div><div className="v">{acte.nationalite_epoux || '—'}</div></div>
              <div className="detail-item"><div className="k">Document de référence</div><div className="v">{acte.document_reference_epoux || '—'}</div></div>
              <div className="detail-item"><div className="k">Chef de famille</div><div className="v">{acte.chef_famille_epoux || '—'}</div></div>
              <div className="detail-item"><div className="k">Témoin</div><div className="v">{acte.temoin_epoux || '—'}</div></div>
            </div>

            <h4 style={{ marginTop: 20 }}>Épouse</h4>
            <div className="detail-grid">
              <div className="detail-item"><div className="k">Profession</div><div className="v">{acte.profession_epouse}</div></div>
              <div className="detail-item"><div className="k">Née le</div><div className="v">{acte.date_naissance_epouse} à {acte.lieu_naissance_epouse}</div></div>
              <div className="detail-item"><div className="k">Parents</div><div className="v">{acte.prenom_pere_epouse} &amp; {acte.prenom_mere_epouse}</div></div>
              <div className="detail-item"><div className="k">Résidence</div><div className="v">{acte.residence_epouse}</div></div>
              <div className="detail-item"><div className="k">Nationalité</div><div className="v">{acte.nationalite_epouse || '—'}</div></div>
              <div className="detail-item"><div className="k">Document de référence</div><div className="v">{acte.document_reference_epouse || '—'}</div></div>
              <div className="detail-item"><div className="k">Chef de famille</div><div className="v">{acte.chef_famille_epouse || '—'}</div></div>
              <div className="detail-item"><div className="k">Témoin</div><div className="v">{acte.temoin_epouse || '—'}</div></div>
            </div>

            <h4 style={{ marginTop: 20 }}>Centre & enregistrement</h4>
            <div className="detail-grid">
              <div className="detail-item"><div className="k">Centre d'état civil</div><div className="v">{acte.centre_etat_civil || '—'}</div></div>
              <div className="detail-item"><div className="k">Centre de rattachement</div><div className="v">{acte.centre_rattachement || '—'}</div></div>
              <div className="detail-item"><div className="k">Lieu de signature</div><div className="v">{acte.lieu_signature || '—'}</div></div>
              <div className="detail-item"><div className="k">Date de signature</div><div className="v">{acte.date_signature || '—'}</div></div>
              <div className="detail-item"><div className="k">Officier d'état civil</div><div className="v">{acte.officier_etat_civil}</div></div>
              <div className="detail-item"><div className="k">Secrétaire d'état civil</div><div className="v">{acte.secretaire_etat_civil || '—'}</div></div>
              <div className="detail-item"><div className="k">Date d'enregistrement</div><div className="v">{acte.date_enregistrement}</div></div>
              <div className="detail-item"><div className="k">Type de déclaration</div><div className="v">{acte.type_declaration}</div></div>
            </div>

            <div className="form-actions" style={{ justifyContent: 'flex-start', marginTop: 24, gap: 12 }}>
              <Link className="btn btn-outline" to={`/mariages/${id}/modifier`}>✏️ Modifier</Link>
              {canPrint ? (
                <button type="button" className="btn btn-success" onClick={handlePrint}>🖨️ Imprimer l'acte</button>
              ) : (
                <span className="badge badge-orange">À valider par un officier avant impression</span>
              )}
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}
