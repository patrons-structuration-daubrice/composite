// Extraction des champs imprimés au verso de la CNI camerounaise (ceux qui
// ne figurent PAS dans la MRZ) : nom du père, nom de la mère, lieu de
// naissance, profession, date de délivrance, taille, n° CNI.
//
// Principe : on ne se fie pas à des positions fixes (une photo prise de
// travers les décale) mais aux ÉTIQUETTES imprimées ("NOM DU PERE",
// "LIEU DE NAISSANCE"...). La valeur d'un champ est la première ligne
// non vide qui suit son étiquette. Les étiquettes sont comparées de façon
// tolérante (sans accents, sans espaces ni ponctuation) car l'OCR écrit
// parfois "LAMERE" pour "LA MERE".

function normalize(s) {
  return (s || '')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Z0-9]/g, '');
}

// Chaque étiquette = un fragment normalisé qui suffit à l'identifier.
const LABELS = [
  { key: 'fatherName', match: 'NOMDUPERE' },
  { key: 'motherName', match: 'NOMDELAMERE' },
  { key: 'birthPlace', match: 'LIEUDENAISSANCE' },
  { key: 'profession', match: 'PROFESSIONOCCUPATION' },
  { key: 'issueBlock', match: 'DATEDEDELIVRANCE' },
  { key: 'cardNumber', match: 'NUMEROCNI' },
  { key: 'signature', match: 'LEDGSN' },
];

function labelKeyOf(line) {
  const n = normalize(line);
  if (!n) return null;
  // Le mot "PERE"/"MERE" seul suffit si l'OCR a abîmé le reste ("LAMERE").
  const found = LABELS.find((l) => n.includes(l.match));
  if (found) return found.key;
  if (n.includes('FATHERSNAME')) return 'fatherName';
  if (n.includes('MOTHERSNAME')) return 'motherName';
  if (n.includes('PLACEOFBIRTH')) return 'birthPlace';
  if (n.includes('NICNUMBER')) return 'cardNumber';
  return null;
}

// Mots du VOCABULAIRE des étiquettes imprimées : un résidu composé uniquement de
// ces mots (ex. "IE DE NAISSANCE / PLACE OF BIRTH" quand l'OCR a abîmé le début
// du libellé) est le libellé lui-même, pas une valeur.
const LABEL_WORDS = new Set(['LIEU','IE','DE','DU','LA','NAISSANCE','PLACE','OF','BIRTH','NOM','PERE','MERE','FATHER','MOTHER','S','NAME','PROFESSION','OCCUPATION','NUMERO','CNI','NIC','NUMBER','DATE','DELIVRANCE','ISSUE','TAILLE','HEIGHT']);
function isOnlyLabelWords(v) {
  const w = normalizeWords(v);
  return w.length > 0 && w.every((x) => LABEL_WORDS.has(x));
}
function normalizeWords(v) {
  return (v || '').toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^A-Z]+/).filter(Boolean);
}

// Nettoie une valeur de champ (nom, lieu, profession) lue par l'OCR.
// Sur cette carte, les valeurs sont TOUJOURS en majuscules et sans chiffres ;
// le fond guilloché génère en revanche des débris ("be", "mM", "fs", "6"...).
// On garde donc uniquement les mots en majuscules (si il y en a au moins un
// de 3 lettres ou plus) et on retire chiffres et symboles. Renvoie '' si rien
// de crédible ne subsiste — l'appelant passe alors à la ligne suivante au lieu
// de retenir un débris.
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

// Certains champs peuvent se retrouver, selon la mise en page reconnue par
// l'OCR, sur la MÊME ligne que leur étiquette plutôt que sur la ligne
// suivante (plus probable sur une photo pleine page que sur un recadrage
// serré). Pour ces champs, on essaie d'abord d'enlever le texte de
// l'étiquette elle-même (français/anglais, espacement variable) : ce qui
// reste sur la ligne, s'il en reste quelque chose de substantiel, est la
// valeur.
const INLINE_STRIP = {
  fatherName: /NOM\s*DU\s*P[EÈ]RE\s*\/?\s*FATHER\s*'?\s*S?\s*NAME/i,
  motherName: /NOM\s*DE\s*LA\s*M[EÈ]RE\s*\/?\s*MOTHER\s*'?\s*S?\s*NAME/i,
  birthPlace: /LIEU\s*DE\s*NAISSANCE\s*\/?\s*PLACE\s*OF\s*BIRTH/i,
  profession: /PROFESSION\s*\/?\s*OCCUPATION/i,
  cardNumber: /NUM[EÉ]RO\s*CNI\s*\/?\s*NIC\s*NUMBER/i,
};

export function parseCniBackText(rawText) {
  const lines = (rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const fields = {};
  for (let i = 0; i < lines.length; i++) {
    const key = labelKeyOf(lines[i]);
    if (!key || key === 'signature') continue;

    if (key === 'issueBlock') {
      const all = lines.slice(i, i + 4).join(' ');
      const date = all.match(/\b(\d{2})[.\/-](\d{2})[.\/-](\d{4})\b/);
      const height = all.match(/\b(\d)[,.](\d{2})\s?m\b/i);
      if (date) fields.issueDate = `${date[3]}-${date[2]}-${date[1]}`;
      if (height) fields.height = `${height[1]},${height[2]} m`;
      continue;
    }

    if (key === 'cardNumber') {
      // Le n° CNI (2 lettres + 7 à 9 chiffres) est cherché dans la ligne de
      // l'étiquette et les 3 suivantes, espaces et débris ignorés.
      for (let j = i; j < lines.length && j <= i + 3; j++) {
        // Sur la ligne de l'étiquette, on retire d'abord le libellé imprimé pour
        // que ses lettres ne se collent pas au numéro.
        const src = j === i ? lines[j].replace(INLINE_STRIP.cardNumber, ' ') : lines[j];
        const t = src.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/O/g, '0');
        const m = t.match(/(?<![A-Z])[A-Z]{2}\d{7,9}(?!\d)/);
        if (m) { fields.cardNumber = m[0]; break; }
      }
      if (!fields.cardNumber) fields.cardNumber = null;
      continue;
    }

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

  // Le n° CNI imprimé suit toujours le format 2 lettres + 7 à 9 chiffres
  // (0 <-> O étant la confusion OCR la plus fréquente, corrigée avant
  // comparaison). Une valeur qui ne respecte pas exactement ce format
  // après nettoyage est écartée plutôt que proposée telle quelle — se
  // tromper d'un caractère pointerait vers le mauvais document.

  const found = Object.keys(fields).filter((k) => fields[k]).length;
  return { success: found > 0, fields };
}

// "MOUKAT ANDRE" -> "ANDRE" : le premier mot est le nom de famille, le reste
// le(s) prénom(s). Simple heuristique, toujours éditable ensuite.
export function firstNamesOf(fullName) {
  const parts = (fullName || '').trim().split(/\s+/);
  return parts.length > 1 ? parts.slice(1).join(' ') : fullName || '';
}
