import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api/axios';
import StatutBadge from './StatutBadge';

// Affiché en haut d'un écran de détail d'acte : montre le statut, qui l'a
// enregistré / validé, et propose à l'officier d'approuver ou de rejeter
// (avec motif) un acte "en_attente" de son propre sous-centre.
//
//   acte      : la ligne de l'acte (doit contenir statut, sous_centre_id,
//               enregistre_par_nom, valide_par_nom, motif_rejet)
//   apiPath   : chemin de base de l'API pour cet acte, ex: `/naissances/${acte.id_auto}`
//   onUpdated : callback appelé après une approbation/un rejet réussi (recharger le détail)
export default function ApproveBox({ acte, apiPath, onUpdated }) {
  const { user } = useAuth();
  const [loading, setLoading] = useState(false);
  const [showReject, setShowReject] = useState(false);
  const [motif, setMotif] = useState('');
  const [error, setError] = useState('');

  const isOfficierDuCentre = user?.role === 'officier' && user.sous_centre_id === acte.sous_centre_id;

  const approve = async () => {
    setLoading(true);
    setError('');
    try {
      await api.put(`${apiPath}/approve`);
      onUpdated?.();
    } catch (err) {
      setError(err.response?.data?.message || "Erreur lors de l'approbation.");
    } finally {
      setLoading(false);
    }
  };

  const reject = async () => {
    if (!motif.trim()) {
      setError('Le motif du rejet est obligatoire.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await api.put(`${apiPath}/reject`, { motif });
      setShowReject(false);
      onUpdated?.();
    } catch (err) {
      setError(err.response?.data?.message || 'Erreur lors du rejet.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="approve-box">
      <div>
        <div style={{ marginBottom: 6 }}><StatutBadge statut={acte.statut} /></div>
        <p style={{ margin: '2px 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
          Enregistré par <strong>{acte.enregistre_par_nom || '—'}</strong>
        </p>
        {acte.statut === 'validee' && (
          <p style={{ margin: '2px 0', fontSize: '0.85rem', color: 'var(--text-muted)' }}>
            Validé par <strong>{acte.valide_par_nom || '—'}</strong>
          </p>
        )}
        {acte.statut === 'rejetee' && (
          <p style={{ margin: '2px 0', fontSize: '0.85rem', color: 'var(--red)' }}>
            Motif du rejet : {acte.motif_rejet}
          </p>
        )}
        {error && <div className="alert alert-error" style={{ marginTop: 8, marginBottom: 0 }}>{error}</div>}
      </div>

      {isOfficierDuCentre && acte.statut === 'en_attente' && (
        <div className="approve-actions">
          {!showReject ? (
            <>
              <button className="btn btn-outline" onClick={() => setShowReject(true)} disabled={loading}>Rejeter</button>
              <button className="btn btn-primary" onClick={approve} disabled={loading}>
                {loading ? 'Validation…' : '✔ Approuver'}
              </button>
            </>
          ) : (
            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
              <input
                type="text"
                placeholder="Motif du rejet"
                value={motif}
                onChange={(e) => setMotif(e.target.value)}
                style={{ minWidth: 200 }}
              />
              <button className="btn btn-outline" onClick={() => setShowReject(false)} disabled={loading}>Annuler</button>
              <button className="btn btn-danger" onClick={reject} disabled={loading}>Confirmer le rejet</button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
