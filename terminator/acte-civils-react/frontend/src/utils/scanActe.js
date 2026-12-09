import jsQR from 'jsqr';

// Préfixes utilisés par le backend pour générer les numéros d'actes
// (voir backend/controllers/*.controller.js) — utilisés pour déduire le type
// d'acte quand on n'a que le numéro (cas du secours OCR, sans QR code).
const PREFIX_TO_TYPE = {
  'CMR-237-': 'naissance',
  'CMR-MAR-': 'mariage',
  'CMR-DCS-': 'deces',
  'CMR-DIV-': 'divorce',
};

const ACTE_NUMBER_REGEX = /CMR-(?:237|MAR|DCS|DIV)-\d{4,6}/i;

// Charge un fichier image dans un <canvas> hors-écran et renvoie son
// ImageData (nécessaire pour jsQR, qui a besoin des pixels bruts).
function loadImageData(file) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      URL.revokeObjectURL(url);
      resolve({ imageData: ctx.getImageData(0, 0, canvas.width, canvas.height), canvas });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Impossible de charger l'image."));
    };
    img.src = url;
  });
}

// Convertit une chaîne décodée (QR ou OCR) en { type, id } exploitable par
// GET /api/lookup/acte/:type/:id, ou null si le format n'est pas reconnu.
//  - QR code : "naissance:CMR-237-00001" (voir backend/utils/qrcode.js)
//  - OCR (fallback, actes imprimés sans QR) : juste "CMR-237-00001", le type
//    est déduit du préfixe.
export function parseActePayload(text) {
  if (!text) return null;
  const trimmed = text.trim();

  const [maybeType, maybeId] = trimmed.split(':');
  if (maybeId && ['naissance', 'mariage', 'deces', 'divorce'].includes(maybeType)) {
    return { type: maybeType, id: maybeId.trim() };
  }

  const match = trimmed.match(ACTE_NUMBER_REGEX);
  if (match) {
    const id = match[0].toUpperCase();
    const prefix = Object.keys(PREFIX_TO_TYPE).find((p) => id.startsWith(p));
    if (prefix) return { type: PREFIX_TO_TYPE[prefix], id };
  }

  return null;
}

// Tente de lire un QR code sur la photo. Renvoie le texte décodé, ou null
// si aucun QR n'a été trouvé (photo d'un ancien acte sans QR, mauvais
// cadrage, etc.) — pas une erreur en soi, juste "rien trouvé ici".
export async function decodeQrFromImage(file) {
  const { imageData } = await loadImageData(file);
  const result = jsQR(imageData.data, imageData.width, imageData.height);
  return result ? result.data : null;
}

// Secours OCR : lit tout le texte de la photo avec Tesseract.js et tente
// d'y repérer un numéro d'acte au format connu (ex: CMR-237-00001).
// Utilisé uniquement quand aucun QR code n'a été détecté (actes imprimés
// avant l'introduction du QR code). `onProgress` reçoit une valeur 0–1.
export async function ocrActeNumberFromImage(file, onProgress) {
  const { createWorker } = await import('tesseract.js');
  const worker = await createWorker('eng', 1, {
    logger: (m) => {
      if (m.status === 'recognizing text' && typeof m.progress === 'number') {
        onProgress?.(m.progress);
      }
    },
  });
  try {
    const { data } = await worker.recognize(file);
    return parseActePayload(data.text);
  } finally {
    await worker.terminate();
  }
}
