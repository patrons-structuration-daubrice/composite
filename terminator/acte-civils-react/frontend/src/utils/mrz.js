// Lecture de la zone MRZ (Machine Readable Zone) au format TD1, utilisée
// par les cartes d'identité (dont la CNI camerounaise) et normalisée par
// l'OACI (norme ICAO 9303, partie 5) : 3 lignes de 30 caractères, alphabet
// restreint à A-Z, 0-9 et '<' (remplissage), avec des chiffres de contrôle
// intégrés qui permettent de vérifier la lecture SANS intervention humaine.
//
// Référence : ICAO Doc 9303, Part 5 — TD1 size MRTD.

const WEIGHTS = [7, 3, 1];

function charValue(c) {
  if (c >= '0' && c <= '9') return c.charCodeAt(0) - 48;
  if (c >= 'A' && c <= 'Z') return c.charCodeAt(0) - 55; // A=10 ... Z=35
  return 0; // '<' (remplissage) ou tout caractère non reconnu
}

// Calcule le chiffre de contrôle ICAO 9303 (poids 7-3-1 cycliques) d'une chaîne.
export function checkDigit(str) {
  let sum = 0;
  for (let i = 0; i < str.length; i++) {
    sum += charValue(str[i]) * WEIGHTS[i % 3];
  }
  return sum % 10;
}

// Nettoie une ligne de texte issue de l'OCR pour ne garder que l'alphabet
// MRZ valide (A-Z, 0-9, '<'), en convertissant les minuscules et en
// remplaçant tout caractère inattendu par '<'. Complète ou tronque à 30
// caractères.
export function cleanMrzLine(raw, { anchorLastDigit = false } = {}) {
  const upper = (raw || '').toUpperCase().replace(/\s+/g, '');
  let cleaned = '';
  for (const c of upper) {
    if ((c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c === '<') cleaned += c;
  }
  // Ligne 2 du TD1 : elle se termine par le chiffre de contrôle GLOBAL, précédé
  // d'un long bloc de '<'. Si l'OCR a mangé ou ajouté quelques '<', un simple
  // remplissage en fin de ligne décale ce chiffre au milieu et fait échouer le
  // contrôle. On garde donc le dernier chiffre à sa place (position 30) et on
  // ajuste le nombre de '<' juste avant.
  if (anchorLastDigit && cleaned.length >= 20 && /\d$/.test(cleaned)) {
    const last = cleaned.slice(-1);
    const body = cleaned.slice(0, -1);
    return (body + '<'.repeat(29)).slice(0, 29) + last;
  }
  return (cleaned + '<'.repeat(30)).slice(0, 30);
}

// À partir du texte brut renvoyé par l'OCR (potentiellement sur plusieurs
// lignes, avec du bruit), tente d'isoler les 3 lignes de la MRZ. Comme
// l'interface fait cropper l'utilisateur sur la seule bande MRZ avant
// l'OCR, le bruit résiduel est en pratique limité ; on sélectionne les 3
// lignes dont la longueur nettoyée est la plus proche de 30 caractères
// (la longueur exacte d'une ligne MRZ TD1), puis on les remet dans leur
// ordre d'origine. Les chiffres de contrôle (voir parseTD1) restent le
// vrai garde-fou si l'extraction se trompe malgré tout.
export function extractMrzLines(rawText) {
  const candidates = (rawText || '')
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ''))
    .map((l, index) => ({ index, raw: l, cleanedLen: l.replace(/[^A-Za-z0-9<OoIi]/g, '').length }))
    .filter((c) => c.cleanedLen >= 15);

  if (candidates.length < 3) return candidates.map((c, i) => cleanMrzLine(c.raw, { anchorLastDigit: i === 1 }));

  const scored = candidates
    .map((c) => ({ ...c, score: Math.abs(c.cleanedLen - 30) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)
    .sort((a, b) => a.index - b.index);

  return scored.map((c, i) => cleanMrzLine(c.raw, { anchorLastDigit: i === 1 }));
}

function parseDate(yymmdd, kind) {
  if (!/^\d{6}$/.test(yymmdd)) return null;
  const yy = parseInt(yymmdd.slice(0, 2), 10);
  const mm = yymmdd.slice(2, 4);
  const dd = yymmdd.slice(4, 6);
  // Une date manifestement impossible (mois 41, jour 50...) signale une
  // mauvaise lecture : on renvoie null plutôt qu'une date absurde.
  if (parseInt(mm, 10) < 1 || parseInt(mm, 10) > 12 || parseInt(dd, 10) < 1 || parseInt(dd, 10) > 31) return null;
  let year;
  if (kind === 'expiry') {
    // Une date d'expiration de document est toujours dans un futur proche :
    // aucune raison plausible de retomber au XXe siècle. On force donc le
    // 21e siècle (2000-2099), quel que soit yy — sans quoi une expiration
    // comme "36" (2036) serait interprétée à tort comme 1936.
    year = 2000 + yy;
  } else {
    // Date de naissance : yy ne peut pas désigner une année future par
    // rapport à aujourd'hui (personne ne naît dans le futur), donc si yy
    // dépasse les deux derniers chiffres de l'année en cours, il s'agit du
    // XXe siècle.
    const currentYY = new Date().getFullYear() % 100;
    year = yy <= currentYY ? 2000 + yy : 1900 + yy;
  }
  return `${year}-${mm}-${dd}`;
}

// Sépare "NOM<<PRENOMS<<<<<" en { surname, givenNames }.
// Cas normal : le séparateur est "<<". Cas dégradé (fréquent avec un modèle
// OCR qui confond '<' avec 'K' ou 'L') : on n'a plus "<<" mais "K<", "<K",
// "L<"... On accepte alors la première paire [<KL] contenant au moins un '<'.
// Dans les prénoms, on écarte ensuite les blocs composés uniquement de K/L
// (ce sont des '<' de remplissage mal lus).
function splitNameLine(line3) {
  let surnamePart;
  let rest;
  const exact = line3.indexOf('<<');
  if (exact !== -1) {
    surnamePart = line3.slice(0, exact);
    rest = line3.slice(exact + 2);
  } else {
    const m = line3.match(/<[<KL]|[KL]</);
    if (!m) return { surname: line3.replace(/</g, ' ').trim(), givenNames: '' };
    surnamePart = line3.slice(0, m.index);
    rest = line3.slice(m.index + 2);
  }
  const surname = surnamePart.replace(/</g, ' ').trim();
  const givenNames = rest
    .split('<')
    .filter((t) => t && !/^[KL]+$/.test(t))
    .join(' ')
    .trim();
  return { surname, givenNames };
}

// Analyse un triplet de lignes MRZ (déjà nettoyées à 30 caractères chacune)
// et renvoie les champs extraits + le résultat de la vérification de
// chaque chiffre de contrôle. Ne lève jamais d'exception : les champs
// invalides sont simplement marqués `false` dans `checks`, à charge pour
// l'interface d'avertir l'utilisateur plutôt que de faire confiance
// aveuglément à l'OCR.
export function parseTD1(lines) {
  if (!lines || lines.length !== 3 || lines.some((l) => l.length !== 30)) {
    return { success: false, message: 'Impossible de localiser les 3 lignes de la MRZ (30 caractères chacune).' };
  }
  const [line1, line2, line3] = lines;

  const issuingState = line1.slice(2, 5).replace(/</g, '');
  const documentNumberRaw = line1.slice(5, 14);
  const documentNumber = documentNumberRaw.replace(/</g, '');
  const documentNumberCheck = line1[14];
  // Limite connue du chiffre de contrôle ICAO : une lettre et un chiffre dont
  // les valeurs diffèrent d'un multiple de 10 (ex: 6 et G=16) sont
  // indiscernables. Le numéro de document et les dates des CNI étant
  // purement numériques, on rejette toute lettre à ces positions : cela
  // referme ce trou (un "6" lu "G" ne passe plus pour valide).
  const documentNumberValid =
    /^\d+$/.test(documentNumber) && checkDigit(documentNumberRaw).toString() === documentNumberCheck;

  // Champ "données optionnelles" de la ligne 1 (15 caractères, non normalisé
  // par l'OACI — libre à chaque émetteur). Sur la CNI camerounaise
  // observée, ce champ contient en réalité le numéro de CNI IMPRIMÉ sur la
  // carte (ex: "AB06609374"), qui est DIFFÉRENT du numéro de document
  // "documentNumber" ci-dessus (un identifiant interne purement numérique).
  // On l'expose donc séparément : c'est ce numéro-là que l'utilisateur
  // reconnaît et attend de voir pré-rempli, pas l'identifiant interne.
  const optionalData1 = line1.slice(15, 30).replace(/</g, '');
  const printedCardNumber = /^[A-Z]{1,3}\d{5,}$/.test(optionalData1) ? optionalData1 : null;

  const birthDateRaw = line2.slice(0, 6);
  const birthDateCheck = line2[6];
  const birthDateValid = /^\d{6}$/.test(birthDateRaw) && checkDigit(birthDateRaw).toString() === birthDateCheck;
  const sex = line2[7] === '<' ? null : line2[7];

  const expiryDateRaw = line2.slice(8, 14);
  const expiryDateCheck = line2[14];
  const expiryDateValid = /^\d{6}$/.test(expiryDateRaw) && checkDigit(expiryDateRaw).toString() === expiryDateCheck;

  const nationality = line2.slice(15, 18).replace(/</g, '');
  const optional2 = line2.slice(18, 29);
  const compositeCheck = line2[29];
  const compositeInput = line1.slice(5) + line2.slice(0, 7) + line2.slice(8, 15) + optional2;
  const compositeValid = checkDigit(compositeInput).toString() === compositeCheck;

  const { surname, givenNames } = splitNameLine(line3);

  return {
    success: true,
    fields: {
      issuingState,
      documentNumber,
      printedCardNumber,
      birthDate: parseDate(birthDateRaw, 'birth'),
      sex,
      expiryDate: parseDate(expiryDateRaw, 'expiry'),
      nationality,
      surname,
      givenNames,
    },
    checks: {
      documentNumberValid,
      birthDateValid,
      expiryDateValid,
      compositeValid,
    },
    allChecksValid: documentNumberValid && birthDateValid && expiryDateValid && compositeValid,
  };
}

// Point d'entrée pratique : texte OCR brut → résultat MRZ structuré.
export function parseMrzFromOcrText(rawText) {
  const lines = extractMrzLines(rawText);
  return parseTD1(lines);
}

// Filtre de PLAUSIBILITÉ, en plus des chiffres de contrôle.
//
// Un chiffre de contrôle qui "tombe juste" par coïncidence peut laisser
// passer une lecture par ailleurs absurde (ex : reconnaissance du QR code
// ou du fond de la carte plutôt que de la vraie bande MRZ, avec un nom
// truffé de chiffres). On rejette ici tout résultat qui n'a structurellement
// aucun sens pour une CNI camerounaise, INDÉPENDAMMENT des checksums :
// nom/prénoms doivent être composés uniquement de lettres (+ espace/tiret/
// apostrophe), et le pays émetteur doit être CMR. Un résultat qui échoue
// ce test est écarté avant même de regarder ses chiffres de contrôle —
// mieux vaut ne rien proposer qu'un champ manifestement faux du type
// "S5555406609908V2668GSL20LW".
export function isPlausibleTD1(parsed) {
  if (!parsed || !parsed.success) return false;
  const { surname, givenNames, issuingState, nationality } = parsed.fields;
  const nameRe = /^[A-Z](?:[A-Z' -]*[A-Z])?$/;
  if (!surname || !nameRe.test(surname)) return false;
  if (!givenNames || !nameRe.test(givenNames)) return false;
  if (issuingState !== 'CMR') return false;
  if (nationality && !/^[A-Z]{3}$/.test(nationality)) return false;
  return true;
}

// Score de fiabilité d'une lecture MRZ plausible : nombre de chiffres de
// contrôle qui correspondent (0 à 4). Sert à départager plusieurs essais
// de découpage/rotation quand aucun n'est parfait.
export function td1ConfidenceScore(parsed) {
  if (!parsed || !parsed.checks) return 0;
  const { documentNumberValid, birthDateValid, expiryDateValid, compositeValid } = parsed.checks;
  return [documentNumberValid, birthDateValid, expiryDateValid, compositeValid].filter(Boolean).length;
}

// Code pays MRZ (3 lettres, norme ICAO) -> libellé lisible. Seul 'CMR' est
// couvert (seul cas rencontré sur la CNI camerounaise) ; tout autre code
// est renvoyé tel quel plutôt que de risquer une traduction inventée.
const NATIONALITY_LABELS = { CMR: 'Camerounaise' };
export function nationalityLabel(code) {
  return NATIONALITY_LABELS[code] || code || '';
}
