import { useRef, useState } from 'react';
import api from '../api/axios';
import { decodeQrFromImage, ocrActeNumberFromImage, parseActePayload } from '../utils/scanActe';

const TYPE_LABELS = { naissance: 'de naissance', mariage: 'de mariage', deces: 'de décès', divorce: 'de divorce' };

// Modal réutilisable : on lui donne un `label` (ex: "le père") et un
// callback `onApply(data)` appelé avec les champs retrouvés une fois que
// l'utilisateur a confirmé — c'est au formulaire appelant de faire
// correspondre `data` (prenom, nom, date_naissance, lieu_naissance, ...)
// à ses propres noms de champs (prenom_pere, nom_pere, ...).
export default function ScanActeModal({ label, onApply, onClose }) {
  const inputRef = useRef(null);
  const [preview, setPreview] = useState(null);
  const [status, setStatus] = useState('idle'); // idle | reading | not-found | error | found
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [found, setFound] = useState(null); // { type, id, data }

  const reset = () => {
    setPreview(null);
    setStatus('idle');
    setProgress(0);
    setErrorMsg('');
    setFound(null);
  };

  const lookup = async (type, id) => {
    try {
      const { data } = await api.get(`/lookup/acte/${type}/${id}`);
      setFound({ type, id, data: data.data });
      setStatus('found');
    } catch (err) {
      setErrorMsg(err.response?.data?.message || "Cet acte n'a pas été retrouvé.");
      setStatus('error');
    }
  };

  const handleFile = async (file) => {
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    setStatus('reading');
    setErrorMsg('');
    setProgress(0);

    try {
      // 1) On essaie d'abord le QR code (rapide, quasi 100% fiable)
      const qrText = await decodeQrFromImage(file);
      if (qrText) {
        const parsed = parseActePayload(qrText);
        if (parsed) {
          await lookup(parsed.type, parsed.id);
          return;
        }
      }

      // 2) Pas de QR trouvé : secours OCR sur le numéro d'acte imprimé
      //    (actes émis avant l'introduction du QR code)
      const parsed = await ocrActeNumberFromImage(file, setProgress);
      if (parsed) {
        await lookup(parsed.type, parsed.id);
        return;
      }

      setStatus('not-found');
    } catch (err) {
      console.error(err);
      setErrorMsg("Erreur lors de la lecture de l'image.");
      setStatus('error');
    }
  };

  const confirmApply = () => {
    onApply(found.data);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h5>📷 Scanner un acte — {label}</h5>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 0 }}>
            Prenez ou importez une photo d'un acte déjà émis par le système (avec son QR code) pour
            pré-remplir automatiquement les informations. Vous pourrez toujours les corriger avant
            d'enregistrer.
          </p>

          {status === 'idle' && (
            <div className="form-group">
              <input
                ref={inputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => handleFile(e.target.files[0])}
              />
            </div>
          )}

          {preview && <img src={preview} alt="Aperçu" style={{ maxWidth: '100%', maxHeight: 220, borderRadius: 8, margin: '10px 0' }} />}

          {status === 'reading' && (
            <div className="alert alert-info">
              Lecture en cours… {progress > 0 ? `${Math.round(progress * 100)}%` : ''}
            </div>
          )}

          {status === 'not-found' && (
            <div>
              <div className="alert alert-error">
                Aucun QR code ni numéro d'acte reconnaissable sur cette photo. Essayez une photo
                mieux cadrée et mieux éclairée, ou saisissez les informations manuellement.
              </div>
              <button className="btn btn-outline" onClick={reset}>Réessayer</button>
            </div>
          )}

          {status === 'error' && (
            <div>
              <div className="alert alert-error">{errorMsg}</div>
              <button className="btn btn-outline" onClick={reset}>Réessayer</button>
            </div>
          )}

          {status === 'found' && found && (
            <div>
              <div className="alert alert-success">
                Acte {TYPE_LABELS[found.type] || found.type} n°{found.id} trouvé.
              </div>
              <ul style={{ fontSize: '0.85rem', paddingLeft: 18 }}>
                {Object.entries(found.data).filter(([, v]) => v).map(([k, v]) => (
                  <li key={k}><strong>{k}</strong> : {String(v)}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>Annuler</button>
          {status === 'found' && (
            <button className="btn btn-primary" onClick={confirmApply}>Appliquer ces informations</button>
          )}
        </div>
      </div>
    </div>
  );
}
