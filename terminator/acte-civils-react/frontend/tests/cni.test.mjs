// Tests du décodage de CNI. Lancer : npm test
// Les jeux de données sont FICTIFS mais calqués sur la structure réelle
// observée sur une vraie CNI camerounaise (n° CNI imprimé dans les données
// optionnelles de la ligne 1, expiration en 20xx, ordre des étiquettes).
import test from 'node:test';
import assert from 'node:assert/strict';
import { parseTD1, parseMrzFromOcrText, checkDigit } from '../src/utils/mrz.js';
import { parseCniBackText, firstNamesOf } from '../src/utils/cniBack.js';

const L1 = 'I<CMR1234567892AB01234567<<<<<'; // n° doc 123456789, n° CNI AB01234567
const L2 = '9001158M3601156CMR<<<<<<<<<<<0';
const L3 = 'DUPONT<<JEAN<PIERRE<<<<<<<<<<<';

// Recalcule les chiffres de contrôle pour que le jeu de test reste valide
function build() {
  const doc = '123456789';
  const l1 = 'I<CMR' + doc + checkDigit(doc) + 'AB01234567<<<<<';
  const b = '900115', e = '360115';
  const opt2 = '<'.repeat(11);
  const comp = checkDigit(l1.slice(5) + b + checkDigit(b) + e + checkDigit(e) + opt2);
  const l2 = b + checkDigit(b) + 'M' + e + checkDigit(e) + 'CMR' + opt2 + comp;
  return [l1, l2, L3];
}

test('MRZ valide : champs et chiffres de contrôle', () => {
  const r = parseTD1(build());
  assert.equal(r.allChecksValid, true);
  assert.equal(r.fields.surname, 'DUPONT');
  assert.equal(r.fields.givenNames, 'JEAN PIERRE');
  assert.equal(r.fields.birthDate, '1990-01-15');
  assert.equal(r.fields.expiryDate, '2036-01-15'); // régression : ne doit jamais valoir 1936
  assert.equal(r.fields.printedCardNumber, 'AB01234567'); // n° imprimé, pas l'identifiant interne
  assert.equal(r.fields.documentNumber, '123456789');
});

test('MRZ : une erreur de lecture est détectée par les checksums', () => {
  const [l1, l2, l3] = build();
  const bad = l1.replace('123456789', '12345G789');
  assert.equal(parseTD1([bad, l2, l3]).checks.documentNumberValid, false);
});

test('MRZ : lignes bruitées et erreurs sur le code pays ne cassent pas les champs utiles', () => {
  const [l1, l2, l3] = build();
  const noisy = ['xx', l1.replace('I<CMR', 'E<CWR'), l2, l3].join('\n');
  const r = parseMrzFromOcrText(noisy);
  assert.equal(r.allChecksValid, true);
  assert.equal(r.fields.surname, 'DUPONT');
});

test('MRZ : date impossible -> null', () => {
  const r = parseTD1(['I<CMR<<<<<<<<<<<<<<<<<<<<<<<<<'.padEnd(30, '<'), '9041508F3651509CMR<<<<<<<<<<<0', L3]);
  assert.equal(r.fields.birthDate, null);
});

const BACK = `NOM DU PERE / FATHER 'S NAME
DUPONT MARC

NOM DE LAMERE / MOTHER 'S NAME
MARTIN CLAIRE
LIEU DE NAISSANCE / PLACE OF BIRTH
YAOUNDE

PROFESSION / OCCUPATION
SANS PROFESSION

DATE DE DELIVRANCE/ = TAILLE/
DATE OF ISSUE HEIGHT
19.05.2026 1,71m
NUMERO CNI/ NIC NUMBER
AB01234567`;

test('Verso : extraction par étiquettes', () => {
  const r = parseCniBackText(BACK);
  assert.equal(r.success, true);
  assert.equal(r.fields.fatherName, 'DUPONT MARC');
  assert.equal(r.fields.motherName, 'MARTIN CLAIRE');
  assert.equal(r.fields.birthPlace, 'YAOUNDE');
  assert.equal(r.fields.profession, 'SANS PROFESSION');
  assert.equal(r.fields.issueDate, '2026-05-19');
  assert.equal(r.fields.cardNumber, 'AB01234567');
  assert.equal(firstNamesOf(r.fields.fatherName), 'MARC');
});

test('Verso : n° CNI mal lu (0 -> N) écarté, texte sans rapport rejeté', () => {
  assert.equal(parseCniBackText(BACK.replace('AB01234567', 'ABN1234567')).fields.cardNumber, null);
  assert.equal(parseCniBackText('blabla\nxx yy').success, false);
});

import { parseCniFrontText } from '../src/utils/cniFront.js';

test('Recto : nom, prénoms, date de naissance, sexe extraits par étiquette', () => {
  const raw = [
    'NOM / SURNAME',
    'MOTASSI',
    'PRENOMS / GIVEN NAMES',
    'SAMUEL',
    'DATE DE NAISSANCE / DATE OF BIRTH        SEXE / SEX',
    '13.01.2002',
    'M',
  ].join('\n');
  const r = parseCniFrontText(raw);
  assert.equal(r.success, true);
  assert.equal(r.fields.surname, 'MOTASSI');
  assert.equal(r.fields.givenNames, 'SAMUEL');
  assert.equal(r.fields.birthDate, '2002-01-13');
});

import { isPlausibleTD1, td1ConfidenceScore } from '../src/utils/mrz.js';

test('MRZ : un nom truffé de chiffres (lecture du QR code / du fond) est jugé implausible', () => {
  const garbage = {
    success: true,
    fields: { surname: 'S5555406609908V2668GSL20LW', givenNames: 'SAMUEL A', issuingState: 'CMR', nationality: 'WI9' },
    checks: {},
  };
  assert.equal(isPlausibleTD1(garbage), false);
});

test('MRZ : une lecture propre (noms alphabétiques, pays CMR) est jugée plausible', () => {
  const clean = {
    success: true,
    fields: { surname: 'MOTASSI', givenNames: 'SAMUEL', issuingState: 'CMR', nationality: 'CMR' },
    checks: { documentNumberValid: true, birthDateValid: true, expiryDateValid: false, compositeValid: true },
  };
  assert.equal(isPlausibleTD1(clean), true);
  assert.equal(td1ConfidenceScore(clean), 3);
});

test('Verso : un débris OCR isolé en tête/fin de valeur est retiré ("BI MANJO o" -> "MANJO")', () => {
  const raw = ['LIEU DE NAISSANCE / PLACE OF BIRTH', 'BI MANJO o', 'PROFESSION / OCCUPATION', 'SANS PROFESSION n'].join('\n');
  const r = parseCniBackText(raw);
  assert.equal(r.fields.birthPlace, 'MANJO');
  assert.equal(r.fields.profession, 'SANS PROFESSION');
});

test("Verso : n° CNI reconnu même collé à son étiquette sur une seule ligne (OCR pleine page, pas de recadrage serré)", () => {
  const r = parseCniBackText('NUMERO CNI / NIC NUMBER AB06609374');
  assert.equal(r.fields.cardNumber, 'AB06609374');
});

test("Recto : nom collé à son étiquette sur une seule ligne (OCR pleine page)", () => {
  const raw = ['NOM / SURNAME MOTASSI', 'PRENOMS / GIVEN NAMES', 'SAMUEL'].join('\n');
  const r = parseCniFrontText(raw);
  assert.equal(r.fields.surname, 'MOTASSI');
  assert.equal(r.fields.givenNames, 'SAMUEL');
});

test('Verso : une valeur d\'un seul caractère sans lettre ("0") est un débris OCR, ignorée', () => {
  const raw = ['PROFESSION / OCCUPATION', '0', 'LIEU DE NAISSANCE / PLACE OF BIRTH', 'MANJO'].join('\n');
  const r = parseCniBackText(raw);
  assert.equal(r.fields.profession, undefined);
  assert.equal(r.fields.birthPlace, 'MANJO');
});

// --- Régressions : modèle OCR qui lit '<' comme 'K'/'L' (tesseract.js best_int) ---

test('MRZ : "<" lu "K"/"L" dans la ligne des noms -> nom et prénom quand même extraits', () => {
  const txt = ['I<CMR1021358992AB06609374<<<<<', '0201139M3605196CMR<<<<<<<<<<<6', 'MOTASSI<K<SAMUEL<KLLLLLLLKLLLKKL'].join('\n');
  const r = parseMrzFromOcrText(txt);
  assert.equal(r.fields.surname, 'MOTASSI');
  assert.equal(r.fields.givenNames, 'SAMUEL');
});

test('MRZ : ligne 2 trop courte (des "<" perdus) -> le chiffre de contrôle final reste à sa place', () => {
  const txt = ['I<CMR1021358992AB06609374<<<<<', '0201139M3605196CMR<<<<<<<<6', 'MOTASSI<<SAMUEL<<<<<<<<<<<<<<<'].join('\n');
  const r = parseMrzFromOcrText(txt);
  assert.equal(r.allChecksValid, true);
});

test('Verso : queue de bruit lue après un libellé ("be", "mM") n\'est pas prise pour la valeur', () => {
  const raw = ["NOM DU PERE / FATHER 'S NAME be", 'Se )=6MOUKAT ANDRE fs', "NOM DE LA MERE / MOTHER 'S NAME mM", 'KOUHANLOG EPIPHANIE <x',
    'MN IE DE NAISSANCE / PLACE OF BIRTH x', 'mm ©6MANJO On'].join('\n');
  const f = parseCniBackText(raw).fields;
  assert.equal(f.fatherName, 'MOUKAT ANDRE');
  assert.equal(f.motherName, 'KOUHANLOG EPIPHANIE');
  assert.equal(f.birthPlace, 'MANJO');
});

test('Recto : "NOM/SURNAME 102135899" (n° imprimé à droite) -> le nom est pris sur la ligne suivante', () => {
  const raw = ['NOM/SURNAME 102135899', 'MOTASSI', 'erénoue ge NAMES', 'SAMUEL', 'DATE DE NAISSANC iS OF BIRTH', '43.01.2002'].join('\n');
  const r = parseCniFrontText(raw).fields;
  assert.equal(r.surname, 'MOTASSI');
  assert.equal(r.givenNames, 'SAMUEL');
  assert.equal(r.birthDate, undefined); // jour 43 impossible : rejeté
});
