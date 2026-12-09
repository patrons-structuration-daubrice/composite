// Port fidèle des fonctions PHP de conversion en toutes lettres
// (convertirEnMots, convertirHeure, convertirEnMot, convertirHeureEnMots, dateEnLettres)

// Nombres 0-31 en lettres (jours du mois + composantes des années) — identique à l'original PHP,
// avec un complément 40-90 ajouté par sécurité pour ne pas planter sur des années futures (>= 2040).
const NOMBRES = {
  0: 'zéro ', 1: 'un', 2: 'deux', 3: 'trois', 4: 'quatre',
  5: 'cinq', 6: 'six', 7: 'sept', 8: 'huit', 9: 'neuf',
  10: 'dix', 11: 'onze', 12: 'douze', 13: 'treize',
  14: 'quatorze', 15: 'quinze', 16: 'seize', 17: 'dix-sept',
  18: 'dix-huit', 19: 'dix-neuf', 20: 'vingt',
  21: 'vingt et un', 22: 'vingt-deux', 23: 'vingt-trois',
  24: 'vingt-quatre', 25: 'vingt-cinq', 26: 'vingt-six',
  27: 'vingt-sept', 28: 'vingt-huit', 29: 'vingt-neuf',
  30: 'trente', 31: 'trente et un',
  // Complément (absent de l'original, ajouté pour robustesse sur les dizaines d'années)
  40: 'quarante', 50: 'cinquante', 60: 'soixante',
  70: 'soixante-dix', 80: 'quatre-vingts', 90: 'quatre-vingt-dix',
};

// Heures 0-23 en lettres — identique à l'original (noter "une" au lieu de "un" pour 1h, comme en PHP)
const HEURES = {
  0: 'zéro ', 1: 'une', 2: 'deux', 3: 'trois', 4: 'quatre',
  5: 'cinq', 6: 'six', 7: 'sept', 8: 'huit', 9: 'neuf',
  10: 'dix', 11: 'onze', 12: 'douze', 13: 'treize',
  14: 'quatorze', 15: 'quinze', 16: 'seize', 17: 'dix-sept',
  18: 'dix-huit', 19: 'dix-neuf', 20: 'vingt',
  21: 'vingt et un', 22: 'vingt-deux', 23: 'vingt-trois',
};

// Minutes 0-31 en lettres (avec suffixe) — identique à l'original
const MINUTES = {
  0: 'zéro minutes', 1: 'une minute', 2: 'deux minutes', 3: 'trois minutes',
  4: 'quatre minutes', 5: 'cinq minutes', 6: 'six minutes',
  7: 'sept minutes', 8: 'huit minutes', 9: 'neuf minutes',
  10: 'dix minutes', 11: 'onze minutes', 12: 'douze minutes',
  13: 'treize minutes', 14: 'quatorze minutes', 15: 'quinze minutes',
  16: 'seize minutes', 17: 'dix-sept minutes', 18: 'dix-huit minutes',
  19: 'dix-neuf minutes', 20: 'vingt minutes',
  21: 'vingt et une minutes', 22: 'vingt-deux minutes',
  23: 'vingt-trois minutes', 24: 'vingt-quatre minutes',
  25: 'vingt-cinq minutes', 26: 'vingt-six minutes',
  27: 'vingt-sept minutes', 28: 'vingt-huit minutes',
  29: 'vingt-neuf minutes', 30: 'trente minutes',
  31: 'trente et une minutes',
};

const MOIS = {
  1: 'janvier', 2: 'février', 3: 'mars', 4: 'avril', 5: 'mai', 6: 'juin',
  7: 'juillet', 8: 'août', 9: 'septembre', 10: 'octobre', 11: 'novembre', 12: 'décembre',
};

const MOIS_FR_DEPUIS_EN = {
  January: 'janvier', February: 'février', March: 'mars', April: 'avril',
  May: 'mai', June: 'juin', July: 'juillet', August: 'août',
  September: 'septembre', October: 'octobre', November: 'novembre', December: 'décembre',
};

function convertirEnMots(nombre) {
  return NOMBRES[nombre] ?? String(nombre);
}

function convertirHeure(nombre) {
  return HEURES[nombre] ?? String(nombre);
}

function convertirEnMot(nombre) {
  return MINUTES[nombre] ?? `${nombre} minutes`;
}

// heure : "HH:MM" ou "HH:MM:SS"
function convertirHeureEnMots(heure) {
  const [h, m] = String(heure).split(':');
  return `${convertirHeure(parseInt(h, 10))} heures ${convertirEnMot(parseInt(m, 10))}`;
}

// date : "YYYY-MM-DD" -> "dix mars deux mille vingt-quatre"
function dateEnLettres(date) {
  const d = new Date(date);
  const jour = d.getDate();
  const moisNum = d.getMonth() + 1;
  const annee = d.getFullYear();

  const jourEnMots = convertirEnMots(jour);
  let anneeEnMots = '';

  if (annee >= 2000) {
    const mille = Math.floor(annee / 1000);
    const cent = Math.floor((annee % 1000) / 100);
    const dizaines = Math.floor((annee % 100) / 10);
    const unites = annee % 10;

    anneeEnMots = `${convertirEnMots(mille)} mille`;
    if (cent > 0) anneeEnMots += ` ${convertirEnMots(cent)}`;
    if (dizaines > 0) anneeEnMots += ` ${convertirEnMots(dizaines * 10)}`;
    if (unites > 0) anneeEnMots += ` ${convertirEnMots(unites)}`;
  }

  return `${jourEnMots} ${MOIS[moisNum]} ${anneeEnMots.trim()}`;
}

// date : "YYYY-MM-DD" -> "10 mars 2024" (mois en français, jour/année en chiffres)
function dateFormateeFr(date) {
  const d = new Date(date);
  const jour = d.getDate();
  const moisEn = d.toLocaleString('en-US', { month: 'long' });
  const annee = d.getFullYear();
  return `${jour} ${MOIS_FR_DEPUIS_EN[moisEn] || moisEn} ${annee}`;
}

module.exports = {
  convertirEnMots,
  convertirHeure,
  convertirEnMot,
  convertirHeureEnMots,
  dateEnLettres,
  dateFormateeFr,
};
