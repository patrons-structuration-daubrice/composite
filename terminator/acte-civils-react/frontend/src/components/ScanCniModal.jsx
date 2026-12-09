import { useEffect, useRef, useState } from 'react';
import { parseMrzFromOcrText, nationalityLabel, isPlausibleTD1, td1ConfidenceScore } from '../utils/mrz';
import { parseCniBackText, firstNamesOf } from '../utils/cniBack';
import { parseCniFrontText } from '../utils/cniFront';

// ---------------------------------------------------------------------
// Scan de CNI ENTIÈREMENT AUTOMATIQUE, à partir des DEUX photos de la
// carte :
//
//  - le RECTO (la photo du visage) : sert de SECOURS pour nom/prénoms/
//    date de naissance si la MRZ ne se lit pas bien sur cette photo-là ;
//  - le VERSO (le QR code, la bande MRZ et le bloc de texte imprimé) :
//    c'est la source principale — MRZ pour nom/prénoms/date de
//    naissance/nationalité (avec chiffres de contrôle), texte imprimé
//    pour n° CNI/lieu de naissance/profession/parents.
//
// Dès que les deux photos sont choisies, l'analyse se lance seule :
//   1) découpe automatique de la bande MRZ sur le verso (plusieurs
//      largeurs et les deux sens de rotation essayés, on garde la
//      lecture dont les chiffres de contrôle ICAO 9303 sont valides) ;
//   2) lecture par étiquettes du bloc de texte restant du verso ;
//   3) lecture par étiquettes du recto (nom/prénoms/date de naissance),
//      utilisée uniquement pour compléter ce que la MRZ n'a pas donné ;
//   4) écran de relecture, toujours éditable, avant d'appliquer les
//      champs à l'acte.
//
// Seule intervention manuelle possible : pivoter une photo entière si
// elle a été prise de travers (aucun recadrage à la souris).
//
// `onApply(fields)` reçoit { surname, givenNames, birthDate, nationality,
// printedCardNumber, birthPlace, profession, fatherName, motherName }.
// ---------------------------------------------------------------------

function rotateCanvas(source, angle) {
  const a = ((angle % 360) + 360) % 360;
  const swap = a === 90 || a === 270;
  const canvas = document.createElement('canvas');
  canvas.width = swap ? source.height : source.width;
  canvas.height = swap ? source.width : source.height;
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate((a * Math.PI) / 180);
  ctx.drawImage(source, -source.width / 2, -source.height / 2);
  ctx.restore();
  return canvas;
}

function upscaleCanvas(source, targetW) {
  const scale = Math.max(1, targetW / source.width);
  if (scale === 1) return source;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(source.width * scale);
  canvas.height = Math.round(source.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function cropCanvas(source, sx, sy, sw, sh) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(sw));
  canvas.height = Math.max(1, Math.round(sh));
  canvas.getContext('2d').drawImage(source, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  return canvas;
}

// Fraction inconnue à l'avance de la largeur du verso occupée par la
// bande MRZ (dépend du cadrage) : on essaie plusieurs largeurs plausibles.
const MRZ_BAND_FRACTIONS = [0.30, 0.24, 0.38];

async function findMrz(worker, working) {
  let best = null;
  let bestScore = -1;
  let bestFraction = MRZ_BAND_FRACTIONS[0];
  await worker.setParameters({
    tessedit_char_whitelist: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<',
    tessedit_pageseg_mode: '6',
  });
  for (const frac of MRZ_BAND_FRACTIONS) {
    const bandW = working.width * frac;
    const band = cropCanvas(working, working.width - bandW, 0, bandW, working.height);
    for (const angle of [-90, 90]) {
      const rotated = upscaleCanvas(rotateCanvas(band, angle), 900);
      const { data } = await worker.recognize(rotated);
      const parsed = parseMrzFromOcrText(data.text);
      // On écarte d'emblée toute lecture structurellement absurde (nom
      // truffé de chiffres, pays émetteur différent de CMR...) — voir
      // isPlausibleTD1. Un découpage qui tombe sur le QR code ou le fond
      // de la carte produit ce genre de résultat, et un chiffre de
      // contrôle qui "passe" par coïncidence ne le rend pas fiable pour
      // autant : mieux vaut ne rien proposer qu'un champ manifestement faux.
      if (!isPlausibleTD1(parsed)) continue;
      const score = td1ConfidenceScore(parsed);
      if (score > bestScore) {
        best = parsed;
        bestScore = score;
        bestFraction = frac;
      }
      if (best.allChecksValid) return { result: best, fraction: bestFraction };
    }
  }
  return { result: best, fraction: bestFraction };
}

async function findPrintedBackFields(worker, working, mrzFraction) {
  await worker.setParameters({ tessedit_char_whitelist: '', tessedit_pageseg_mode: '6' });
  const mainW = working.width * Math.min(0.96, 1 - mrzFraction + 0.06);
  const main = upscaleCanvas(cropCanvas(working, 0, 0, mainW, working.height), 1400);
  const { data } = await worker.recognize(main);
  return parseCniBackText(data.text);
}

async function findPrintedFrontFields(worker, working) {
  await worker.setParameters({ tessedit_char_whitelist: '', tessedit_pageseg_mode: '6' });
  const { data } = await worker.recognize(upscaleCanvas(working, 1400));
  return parseCniFrontText(data.text);
}

async function runAutoAnalysis(workingVerso, workingRecto, onProgress) {
  const { createWorker } = await import('tesseract.js');
  // Modèle « fast » hébergé localement (public/tessdata/eng.traineddata) et non
  // le modèle par défaut de tesseract.js (« best_int »), qui confond le
  // caractère de remplissage '<' de la MRZ avec 'K' / 'L' et rend la bande
  // MRZ illisible. Avantage en plus : le modèle n'est plus téléchargé depuis
  // un CDN (utile avec une connexion instable).
  const worker = await createWorker('eng', 1, {
    langPath: `${import.meta.env.BASE_URL}tessdata`,
    gzip: false,
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') onProgress(m.progress);
    },
  });
  try {
    const { result: mrz, fraction } = await findMrz(worker, workingVerso);
    const back = await findPrintedBackFields(worker, workingVerso, fraction);
    const front = await findPrintedFrontFields(worker, workingRecto);
    return {
      mrz,
      back: back.success ? back.fields : null,
      front: front.success ? front.fields : null,
    };
  } finally {
    await worker.terminate();
  }
}

// Construit le brouillon éditable. Priorité : MRZ (vérifiée par chiffres
// de contrôle) > texte du recto en secours, pour nom/prénoms/date de
// naissance/nationalité. Le reste (n° CNI, lieu de naissance, profession,
// parents) ne peut venir que du verso.
function buildDraft(mrz, back, front) {
  const m = mrz ? mrz.fields : {};
  const b = back || {};
  const f = front || {};
  return {
    givenNames: m.givenNames || f.givenNames || '',
    surname: m.surname || f.surname || '',
    birthDate: m.birthDate || f.birthDate || '',
    nationality: m.nationality ? nationalityLabel(m.nationality) : '',
    printedCardNumber: m.printedCardNumber || b.cardNumber || '',
    profession: b.profession || '',
    birthPlace: b.birthPlace || '',
    fatherName: b.fatherName || '',
    motherName: b.motherName || '',
  };
}

const DRAFT_ROWS = [
  ['givenNames', 'Prénom(s)'],
  ['surname', 'Nom'],
  ['printedCardNumber', 'N° CNI'],
  ['profession', 'Profession'],
  ['birthDate', 'Date de naissance', 'date'],
  ['birthPlace', 'Lieu de naissance'],
  ['nationality', 'Nationalité'],
];

// Un côté de la carte (recto ou verso) : choix du fichier + chargement
// dans un canvas de travail (avec rotation manuelle possible).
function useCardSide() {
  const [file, setFile] = useState(null);
  const [rotation, setRotation] = useState(0);
  const [version, setVersion] = useState(0); // incrémenté quand le canvas de base est prêt
  const [loading, setLoading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState(null);
  const baseRef = useRef(null);
  const workingRef = useRef(null);

  useEffect(() => {
    if (!file) {
      baseRef.current = null;
      workingRef.current = null;
      setPreviewUrl(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      if (cancelled) return;
      const MAX_DIM = 2000;
      const scale = Math.min(1, MAX_DIM / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
      baseRef.current = canvas;
      setRotation(0);
      setLoading(false);
      setVersion((v) => v + 1);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      if (!cancelled) setLoading(false);
    };
    img.src = url;
    return () => { cancelled = true; };
  }, [file]);

  useEffect(() => {
    if (!baseRef.current) return;
    const working = rotateCanvas(baseRef.current, rotation);
    workingRef.current = working;
    setPreviewUrl(working.toDataURL('image/jpeg', 0.85));
  }, [rotation, version]);

  return { file, setFile, rotation, setRotation, version, loading, previewUrl, workingRef };
}

function SidePicker({ title, hint, side, onReset }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <p style={{ fontSize: '0.85rem', margin: '0 0 4px', fontWeight: 600 }}>{title}</p>
      {!side.file && (
        <>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 0 }}>{hint}</p>
          <input type="file" accept="image/*" capture="environment" onChange={(e) => side.setFile(e.target.files[0] || null)} />
          {side.loading && <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Chargement…</p>}
        </>
      )}
      {side.file && side.previewUrl && (
        <>
          <div style={{ display: 'flex', gap: 6, marginBottom: 6 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => side.setRotation((r) => (r + 270) % 360)}>⟲</button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => side.setRotation((r) => (r + 90) % 360)}>⟳</button>
            <button type="button" className="btn btn-outline btn-sm" onClick={onReset}>🔄 Changer</button>
          </div>
          <img src={side.previewUrl} alt={title} style={{ maxWidth: '100%', maxHeight: 180, borderRadius: 6, display: 'block' }} />
        </>
      )}
    </div>
  );
}

export default function ScanCniModal({ label, onApply, onClose }) {
  const recto = useCardSide();
  const verso = useCardSide();

  const [phase, setPhase] = useState('pick'); // pick | analyzing | review | failed
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [draft, setDraft] = useState(null);
  const [hadMrz, setHadMrz] = useState(false);
  const [mrzChecksOk, setMrzChecksOk] = useState(null);

  const runIdRef = useRef(0);
  const bothReady = Boolean(recto.previewUrl && verso.previewUrl);

  // Lance (ou relance) l'analyse automatique dès que les deux photos
  // (orientation comprise) sont prêtes.
  useEffect(() => {
    if (!bothReady) {
      setPhase('pick');
      return;
    }
    const workingRecto = recto.workingRef.current;
    const workingVerso = verso.workingRef.current;
    if (!workingRecto || !workingVerso) return;

    const runId = ++runIdRef.current;
    setPhase('analyzing');
    setProgress(0);
    setErrorMsg('');

    runAutoAnalysis(workingVerso, workingRecto, setProgress)
      .then(({ mrz, back, front }) => {
        if (runIdRef.current !== runId) return;
        if (!mrz && !back && !front) {
          setPhase('failed');
          setErrorMsg(
            "L'analyse automatique n'a rien reconnu de fiable sur ces photos. " +
            'Vérifiez que les deux faces sont bien à plat, nettes et sans reflet — ' +
            'ou pivotez une photo ci-dessous si elle a été prise de travers.'
          );
          return;
        }
        setHadMrz(Boolean(mrz));
        setMrzChecksOk(mrz ? mrz.allChecksValid : null);
        setDraft(buildDraft(mrz, back, front));
        setPhase('review');
      })
      .catch((err) => {
        if (runIdRef.current !== runId) return;
        console.error(err);
        setPhase('failed');
        setErrorMsg("Erreur lors de l'analyse automatique des images.");
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bothReady, recto.rotation, recto.version, verso.rotation, verso.version]);

  const updateDraft = (key, value) => setDraft((d) => ({ ...d, [key]: value }));

  const confirmApply = () => {
    onApply(draft);
    onClose();
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-box" style={{ maxWidth: 560 }} onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <h5>🪪 Scanner une CNI — {label}</h5>
          <button className="modal-close" onClick={onClose}>×</button>
        </div>

        <div className="modal-body">
          {phase !== 'review' && (
            <>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: 0 }}>
                Photographiez les <strong>deux faces</strong> de la CNI. L'analyse démarre
                automatiquement dès que les deux photos sont choisies — aucun recadrage n'est
                nécessaire.
              </p>
              <SidePicker
                title="1. Recto (photo du visage)"
                hint="Sert à vérifier/compléter nom, prénoms et date de naissance."
                side={recto}
                onReset={() => recto.setFile(null)}
              />
              <SidePicker
                title="2. Verso (QR code)"
                hint="Contient le n° CNI, le lieu de naissance, la profession et la bande MRZ."
                side={verso}
                onReset={() => verso.setFile(null)}
              />

              {phase === 'analyzing' && (
                <div className="alert alert-info">
                  Analyse automatique en cours… {progress > 0 ? `${Math.round(progress * 100)}%` : ''}
                </div>
              )}
              {phase === 'failed' && <div className="alert alert-error">{errorMsg}</div>}
            </>
          )}

          {phase === 'review' && draft && (
            <div>
              <div className={`alert ${hadMrz ? (mrzChecksOk ? 'alert-success' : 'alert-error') : 'alert-info'}`}>
                {hadMrz
                  ? mrzChecksOk
                    ? '✅ Bande MRZ lue automatiquement, chiffres de contrôle valides — Nom, Prénom, Date de naissance et Nationalité sont fiables.'
                    : "⚠️ Bande MRZ lue mais un chiffre de contrôle ne correspond pas — vérifiez Nom/Prénom/Date de naissance avant d'appliquer."
                  : "La bande MRZ n'a pas pu être lue automatiquement ; Nom/Prénom/Date de naissance viennent du recto (moins fiable, sans chiffre de contrôle) — vérifiez-les."}
              </div>

              <div className="form-grid">
                {DRAFT_ROWS.map(([key, fieldLabel, type]) => (
                  <div className="form-group" key={key}>
                    <label>{fieldLabel}</label>
                    <input
                      type={type === 'date' ? 'date' : 'text'}
                      value={draft[key] || ''}
                      onChange={(e) => updateDraft(key, e.target.value)}
                    />
                  </div>
                ))}
              </div>

              <div className="alert alert-info" style={{ fontSize: '0.8rem', marginTop: 10 }}>
                ℹ️ Le <strong>domicile</strong> n'est imprimé sur aucune des deux faces de ce
                modèle de CNI (nouvelle carte biométrique) — ce champ reste à saisir manuellement.
              </div>

              {(draft.fatherName || draft.motherName) && (
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Lus au passage (utiles pour un acte de mariage) —
                  {draft.fatherName && <> père : <strong>{firstNamesOf(draft.fatherName) || draft.fatherName}</strong>.</>}
                  {draft.motherName && <> mère : <strong>{firstNamesOf(draft.motherName) || draft.motherName}</strong>.</>}
                </p>
              )}

              <button type="button" className="btn btn-outline btn-sm" onClick={() => { recto.setFile(null); verso.setFile(null); setDraft(null); }}>
                🔄 Recommencer avec d'autres photos
              </button>
            </div>
          )}
        </div>

        <div className="modal-footer">
          <button className="btn btn-outline" onClick={onClose}>Annuler</button>
          {phase === 'review' && (
            <button className="btn btn-primary" onClick={confirmApply}>Appliquer ces informations</button>
          )}
        </div>
      </div>
    </div>
  );
}
