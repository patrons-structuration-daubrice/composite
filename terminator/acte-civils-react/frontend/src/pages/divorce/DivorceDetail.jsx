import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import api from '../../api/axios';
import Layout from '../../components/Layout';
import { useAuth } from '../../context/AuthContext';
import ApproveBox from '../../components/ApproveBox';

const API_ORIGIN = (import.meta.env.VITE_API_URL || 'http://localhost:5000/api').replace('/api', '');

export default function DivorceDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const [acte, setActe] = useState(null);
  const [error, setError] = useState('');
  const [soucheMsg, setSoucheMsg] = useState('');

  const reload = useCallback(() => {
    api.get(`/divorces/${id}`)
      .then(({ data }) => setActe(data.data))
      .catch(() => setError('Acte introuvable.'));
  }, [id]);

  useEffect(() => { reload(); }, [reload]);

  const canPrint = user?.role === 'administrateur' || acte?.statut === 'validee';

  const handlePrint = async () => {
    try {
      const { data } = await api.get(`/souche/verifier/divorce/${id}`);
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
    window.open(`${API_ORIGIN}/api/divorces/${id}/acte/souche`, '_blank', 'noopener,noreferrer');
    setSoucheMsg("✅ Acte envoyé à l'impression et archivé dans la souche.");
    setTimeout(() => setSoucheMsg(''), 6000);
  };

  return (
    <Layout title="Détails de l'acte de divorce">
      <Link to="/divorces" className="btn btn-outline btn-sm mb-16">← Retour au registre</Link>
      {error && <div className="alert alert-error">{error}</div>}
      {!acte && !error && <div className="loading-box">Chargement…</div>}

      {acte && <ApproveBox acte={acte} apiPath={`/divorces/${acte.id_auto}`} onUpdated={reload} />}

      {acte && (
        <div className="card">
          <div className="card-header">
            <h3>📄 {acte.prenom_epoux} {acte.nom_epoux} / {acte.prenom_epouse} {acte.nom_epouse}</h3>
            <span className="badge badge-blue">{acte.id}</span>
          </div>
          <div className="card-body">
            {soucheMsg && <div className={`alert ${soucheMsg.startsWith('⛔') ? 'alert-error' : 'alert-success'}`}>{soucheMsg}</div>}
            <div className="detail-grid">
              <div className="detail-item"><div className="k">N° de jugement</div><div className="v">{acte.numero_jugement}</div></div>
              <div className="detail-item"><div className="k">Tribunal</div><div className="v">{acte.tribunal}</div></div>
              <div className="detail-item"><div className="k">Date du jugement</div><div className="v">{acte.date_jugement}</div></div>
              <div className="detail-item"><div className="k">Date du mariage initial</div><div className="v">{acte.date_mariage_initial}</div></div>
              <div className="detail-item"><div className="k">Motif</div><div className="v">{acte.motif || '—'}</div></div>
              <div className="detail-item"><div className="k">Garde des enfants</div><div className="v">{acte.garde_enfants || '—'}</div></div>
              <div className="detail-item"><div className="k">Officier d'état civil</div><div className="v">{acte.officier_etat_civil}</div></div>
              <div className="detail-item"><div className="k">Type de déclaration</div><div className="v">{acte.type_declaration}</div></div>
            </div>
            <div className="form-actions" style={{ justifyContent: 'flex-start', marginTop: 24, gap: 12 }}>
              <Link className="btn btn-outline" to={`/divorces/${id}/modifier`}>✏️ Modifier</Link>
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
