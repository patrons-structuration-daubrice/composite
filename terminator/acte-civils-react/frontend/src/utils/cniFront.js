// Extraction des champs imprimés au RECTO de la CNI camerounaise (le côté
// avec la photo du visage) : nom, prénoms, date de naissance, sexe, date
// d'expiration. Ces champs existent DÉJÀ dans la MRZ (verso), avec un
// chiffre de contrôle qui les rend plus fiables — cette lecture du recto
// ne sert donc que de SECOURS : on ne l'utilise que pour les champs que
// la MRZ n'a pas réussi à fournir (bande MRZ illisible sur cette photo,
// mauvais éclairage...), et pour permettre à l'utilisateur de vérifier
// visuellement que la carte lue est la bonne.
//
// Même principe de repérage que cniBack.js : on cherche les ÉTIQUETTES
// imprimées, pas des positions fixes.

function normalize(s) {
  return (s || '')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]/g, '');
}

// Les étiquettes sont repérées de façon TOLÉRANTE : sur une photo, l'OCR
// abîme souvent une partie du libellé ("erénoue ge NAMES"), mais un fragment
// distinctif survit presque toujours.
function labelKeyOf(line) {
  const n = normalize(line);
  if (!n) return null;
  if (n.includes('SURNAME')) return 'surname';
  if (n.includes('GIVENNAME') || n.includes('PRENOMS') || (n.includes('NAMES') && !n.includes('SURNAME'))) return 'givenNames';
  if (n.includes('DATEOFBIRTH') || n.includes('OFBIRTH') || n.includes('NAISSANC')) return 'birthBlock';
  if (n.includes('EXPIRY') || n.includes('EXPIRATION')) return 'expiryDate';
  return null;
}

// Comme pour le verso (cniBack.js) : sur une photo pleine page, l'étiquette
// et sa valeur se retrouvent parfois collées sur la même ligne OCR
// ("NOM / SURNAME MOTASSI") plutôt que sur deux lignes séparées.
const INLINE_STRIP = {
  surname: /NOM\s*\/?\s*SURNAME/i,
  givenNames: /PRENOMS?\s*\/?\s*GIVEN\s*NAMES?/i,
};

const LABEL_WORDS = new Set(['NOM','SURNAME','PRENOMS','PRENOM','GIVEN','NAMES','NAME','DATE','DE','NAISSANCE','OF','BIRTH','SEXE','SEX','EXPIRATION','EXPIRY','SIGNATURE','HOLDER','S']);
function isOnlyLabelWords(v) {
  const w = (v || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^A-Z]+/).filter(Boolean);
  return w.length > 0 && w.every((x) => LABEL_WORDS.has(x));
}

function cleanValue(v) {
  const s = (v || '').replace(/[^\p{L} '.\-]/gu, ' ').replace(/\s+/g, ' ').trim();
  let words = s.split(' ').filter(Boolean);
  const upper = words.filter((w) => /^[\p{Lu}'.\-]+$/u.test(w));
  if (upper.some((w) => (w.match(/\p{L}/gu) || []).length >= 3)) words = upper;
  while (words.length > 1 && /^\p{L}{1,2}$/u.test(words[0])) words.shift();
  while (words.length > 1 && /^\p{L}{1,2}$/u.test(words[words.length - 1])) words.pop();
  const out = words.join(' ');
  return /\p{L}{3,}/u.test(out) ? out : '';
}

// "13.01.2002" / "13/01/2002" -> "2002-01-13" (format attendu par un <input type="date">).
function toIsoDate(raw) {
  const m = (raw || '').match(/\b(\d{2})[.,\/-](\d{2})[.,\/-](\d{4})\b/);
  if (!m) return null;
  // Date impossible (ex. jour 43 : un "1" lu "4") = mauvaise lecture -> rien.
  if (+m[1] < 1 || +m[1] > 31 || +m[2] < 1 || +m[2] > 12) return null;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export function parseCniFrontText(rawText) {
  const lines = (rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const fields = {};
  for (let i = 0; i < lines.length; i++) {
    const key = labelKeyOf(lines[i]);
    if (!key) continue;

    if (key === 'birthBlock') {
      // Sur la même ligne que la date de naissance se trouve aussi
      // "SEXE/SEX" ; on regarde donc un bloc plus large de lignes
      // suivantes (le fond illustré de cette face génère parfois une
      // ligne OCR parasite entre l'étiquette et la valeur).
      const block = lines.slice(i, i + 4).join(' ');
      const date = toIsoDate(block);
      if (date) fields.birthDate = date;
      const sexMatch = block.match(/\bSEXE?\s*\/?\s*SEX\b[^A-Z]*\b([MF])\b/i) || block.match(/\b([MF])\b\s*$/);
      if (sexMatch) fields.sex = sexMatch[1].toUpperCase();
      continue;
    }

    if (key === 'expiryDate') {
      const d = toIsoDate(lines.slice(i, i + 4).join(' '));
      if (d) fields.expiryDate = d;
      continue;
    }

    // Valeur collée à son étiquette sur la même ligne ? (ex. "NOM/SURNAME 102135899"
    // : le n° de carte imprimé à droite est rejeté par cleanValue, on passe
    // alors à la ligne suivante au lieu de s'arrêter là.)
    let value = '';
    const stripRe = INLINE_STRIP[key];
    if (stripRe) {
      value = cleanValue(lines[i].replace(stripRe, ''));
      if (isOnlyLabelWords(value)) value = '';
    }
    if (!value) {
      for (let j = i + 1; j < lines.length && j <= i + 3; j++) {
        if (labelKeyOf(lines[j])) break;
        value = cleanValue(lines[j]);
        if (value) break;
      }
    }
    if (value && fields[key] === undefined) fields[key] = value;
  }

  const found = Object.keys(fields).filter((k) => fields[k]).length;
  return { success: found > 0, fields };
}
