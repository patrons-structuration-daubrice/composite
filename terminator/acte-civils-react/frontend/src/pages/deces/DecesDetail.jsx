import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axios';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import ApproveBox from '../../components/ApproveBox';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace('/api', '');

export default function DecesDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [acte, setActe] = useState(null);
  const [error, setError] = useState('');
  const [soucheMsg, setSoucheMsg] = useState('');

  const reload = useCallback(() => {
    api.get(`/deces/${id}`)
      .then(({ data }) => setActe(data.data))
      .catch(() => setError('Acte introuvable.'));
  }, [id]);

  useEffect(() => { reload(); }, [reload]);

  const canPrint = user?.role === 'administrateur' || acte?.statut === 'validee';

  const handlePrint = async () => {
    try {
      const { data } = await api.get(`/souche/verifier/deces/${id}`);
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
    window.open(`${API_ORIGIN}/api/deces/${id}/acte/souche`, '_blank', 'noopener,noreferrer');
    setSoucheMsg('✅ Acte envoyé à l\'impression et archivé dans la souche.');
    setTimeout(() => setSoucheMsg(''), 6000);
  };

  return (
    <Layout title="Détails de l'acte de décès">
      <Link to="/deces" className="btn btn-outline btn-sm mb-16">← Retour au registre</Link>
      {error && <div className="alert alert-error">{error}</div>}
      {!acte && !error && <div className="loading-box">Chargement…</div>}

      {acte && <ApproveBox acte={acte} apiPath={`/deces/${acte.id_auto}`} onUpdated={reload} />}

      {acte && (
        <div className="card">
          <div className="card-header">
            <h3>🕊️ {acte.prenom_defunt} {acte.nom_defunt}</h3>
            <span className="badge badge-blue">{acte.id}</span>
          </div>
          <div className="card-body">
            {soucheMsg && <div className={`alert ${soucheMsg.startsWith('⛔') ? 'alert-error' : 'alert-success'}`}>{soucheMsg}</div>}
            <div className="detail-grid">
              <div className="detail-item"><div className="k">Date de naissance</div><div className="v">{acte.date_naissance_defunt}</div></div>
              <div className="detail-item"><div className="k">Lieu de naissance</div><div className="v">{acte.lieu_naissance_defunt || '—'}</div></div>
              <div className="detail-item"><div className="k">Date du décès</div><div className="v">{acte.date_deces}</div></div>
              <div className="detail-item"><div className="k">Lieu du décès</div><div className="v">{acte.lieu_deces}</div></div>
              <div className="detail-item"><div className="k">Sexe</div><div className="v">{acte.sexe_defunt}</div></div>
              <div className="detail-item"><div className="k">Situation matrimoniale</div><div className="v">{acte.situation_matrimoniale || '—'}</div></div>
              <div className="detail-item"><div className="k">Profession</div><div className="v">{acte.profession_defunt || '—'}</div></div>
              <div className="detail-item"><div className="k">Domicile</div><div className="v">{acte.domicile_defunt || '—'}</div></div>
              <div className="detail-item"><div className="k">Nom du père</div><div className="v">{acte.nom_pere_defunt || '—'}</div></div>
              <div className="detail-item"><div className="k">Nom de la mère</div><div className="v">{acte.nom_mere_defunt || '—'}</div></div>
              <div className="detail-item"><div className="k">Proche</div><div className="v">{acte.prenom_proche} {acte.nom_proche} ({acte.relation})</div></div>
              <div className="detail-item"><div className="k">Téléphone du proche</div><div className="v">{acte.telephone_proche}</div></div>
              <div className="detail-item"><div className="k">Officier d'état civil</div><div className="v">{acte.officier_etat_civil}</div></div>
              <div className="detail-item"><div className="k">Date d'enregistrement</div><div className="v">{acte.date_enregistrement}</div></div>
              <div className="detail-item"><div className="k">Type de déclaration</div><div className="v">{acte.type_declaration}</div></div>
            </div>
            <div className="form-actions" style={{ justifyContent: 'flex-start', marginTop: 24, gap: 12 }}>
              <Link className="btn btn-outline" to={`/deces/${id}/modifier`}>✏️ Modifier</Link>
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
