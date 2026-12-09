const PDFDocument = require('pdfkit');
const { pool } = require('../config/db');
const {
  dateEnLettres,
  convertirHeureEnMots,
  dateFormateeFr,
} = require('../utils/frenchWords');
const { appendQrPage } = require('../utils/qrcode');

const NAVY = '#404065';
const NOIR = '#000000';
const FORMAT_PAGE = 'A4';
const MARGE_PAGE = 30;

function header(doc, title, subtitle) {
  doc.rect(0, 0, doc.page.width, 90).fill(NAVY);
  doc.fillColor('#ffffff').fontSize(18).font('Helvetica-Bold')
    .text('RÉPUBLIQUE DU CAMEROUN', 50, 20, { align: 'center' });
  doc.fontSize(9).font('Helvetica').text('Paix - Travail - Patrie', { align: 'center' });
  doc.fontSize(14).font('Helvetica-Bold').text(title, { align: 'center' });
  if (subtitle) doc.fontSize(10).font('Helvetica').text(subtitle, { align: 'center' });
  doc.fillColor('#000000');
  doc.moveDown(3);
}

function field(doc, label, value, x, y, width) {
  doc.font('Helvetica-Bold').fontSize(9).fillColor(NAVY).text(label, x, y, { width });
  doc.font('Helvetica').fontSize(11).fillColor('#000000').text(value ?? '—', x, y + 13, { width });
}

function checkPageOverflow(doc, y, heightNeeded = 40) {
  if (y + heightNeeded > doc.page.height - 70) {
    doc.addPage();
    return 50;
  }
  return y;
}

function twoCols(doc, rows, startY) {
  let y = startY;
  const leftX = 50;
  const rightX = 310;
  const colWidth = 230;
  rows.forEach(([labelL, valL, labelR, valR]) => {
    y = checkPageOverflow(doc, y, 42);
    field(doc, labelL, valL, leftX, y, colWidth);
    if (labelR) field(doc, labelR, valR, rightX, y, colWidth);
    y += 42;
  });
  return y;
}

function footer(doc, officier) {
  const y = doc.page.height - 70;
  doc.moveTo(50, y).lineTo(doc.page.width - 50, y).strokeColor('#cccccc').stroke();
  doc.fontSize(9).fillColor('#555555').font('Helvetica')
    .text(`Document généré électroniquement le ${new Date().toLocaleDateString('fr-FR')} — Officier de l'état civil : ${officier || 'N/A'}`, 50, y + 10, { align: 'center', width: doc.page.width - 100 });
  doc.text('Ce document est une reproduction numérique délivrée par la mairie.', { align: 'center', width: doc.page.width - 100 });
}

// ---------------------------------------------------------------------------
// EXTRAIT DE NAISSANCE — reproduction fidèle du modèle officiel
// Coordonnées, police (Helvetica/Helvetica-Bold), tailles et couleurs
// extraites au caractère près du PDF de référence fourni.
// ---------------------------------------------------------------------------

const BLEU = '#000063';           // couleur exacte des valeurs sur le modèle (RGB 0,0,99)
const POLICE_MODELE = 'Helvetica';
const POLICE_MODELE_GRAS = 'Helvetica-Bold';

// Dimensions exactes de la page du modèle
const PAGE_W = 481.89;
const PAGE_H = 1184.88;
const MARGE_G = 31.2;
const MARGE_D = 450.7; // bord droit du contenu

/** Écrit du texte à une position absolue (x, y = haut du texte), sans retour à la ligne automatique */
function T(doc, str, x, y, font, size, color = NOIR) {
  if (str === undefined || str === null || str === '') return;
  doc.font(font).fontSize(size).fillColor(color).text(String(str), x, y, { lineBreak: false });
}

/** Ligne de pointillés (caractères '.') entre x1 et x2 à la hauteur y */
function pointilles(doc, x1, x2, y, size = 12, color = NOIR) {
  if (x2 <= x1) return;
  doc.font(POLICE_MODELE).fontSize(size).fillColor(color);
  const dotW = doc.widthOfString('.');
  const n = Math.max(0, Math.floor((x2 - x1) / dotW));
  if (n > 0) doc.text('.'.repeat(n), x1, y, { lineBreak: false });
}

/** Séparateur en tirets, centré dans une colonne (utilisé dans l'en-tête bilingue) */
function tirets(doc, x, y, width, size = 12, color = NOIR) {
  doc.font(POLICE_MODELE).fontSize(size).fillColor(color);
  const dashW = doc.widthOfString('-');
  const n = Math.max(0, Math.floor(width / dashW));
  doc.text('-'.repeat(n), x, y, { width, align: 'center', lineBreak: false });
}

// Correspondance officielle bilingue des 10 régions du Cameroun
const REGIONS_EN = {
  'adamaoua': 'Adamawa',
  'centre': 'Centre',
  'est': 'East',
  'extreme-nord': 'Far North',
  'extrême-nord': 'Far North',
  'littoral': 'Littoral',
  'nord': 'North',
  'nord-ouest': 'North West',
  'ouest': 'West',
  'sud': 'South',
  'sud-ouest': 'South West',
};

/** Traduit un nom de région FR (tel que stocké en BD) vers son équivalent officiel EN */
function regionEnAnglais(nomRegionFr) {
  if (!nomRegionFr) return '';
  const cle = nomRegionFr.trim().toLowerCase();
  return REGIONS_EN[cle] || nomRegionFr; // repli : affiche la valeur brute si non reconnue
}

/**
 * Ligne de champ standard : "Label FR (gras)" + "- Label EN (normal)" sur la même ligne,
 * la valeur en bleu, puis une ligne de pointillés en dessous.
 */
function champ(doc, opts) {
  const {
    y, xLabel, labelFr, xLabelEn, labelEn,
    xValue, value, xDotsDebut, xDotsFin = MARGE_D,
    sizeLabel = 13, sizeValue = 12,
    yValueOffset = 0.2, yDotsOffset = 3.0,
  } = opts;

  T(doc, labelFr, xLabel, y, POLICE_MODELE_GRAS, sizeLabel, NOIR);
  if (labelEn) T(doc, labelEn, xLabelEn, y, POLICE_MODELE, sizeLabel, NOIR);
  T(doc, value, xValue, y + yValueOffset, POLICE_MODELE, sizeValue, BLEU);
  pointilles(doc, xDotsDebut, xDotsFin, y + yDotsOffset, sizeValue, NOIR);
}

// ---------------------------------------------------------------------------
// GET /api/naissances/:id/extrait — Copie littérale bilingue de l'acte de naissance
// ---------------------------------------------------------------------------
exports.extraitNaissance = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM naissance WHERE id_auto = ? OR id = ?', [req.params.id, req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Acte introuvable.' });
    const a = rows[0];

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename=extrait_naissance_${a.nom_enfant || a.id}.pdf`);

    const doc = new PDFDocument({ size: [PAGE_W, PAGE_H], margin: 0 });
    doc.pipe(res);
    doc.fillColor(NOIR).strokeColor(NOIR);

    const region = a.region || req.user?.region || 'Ouest';
    const departement = a.departement || req.user?.departement || 'Mifi';
    const arrondissement = a.arrondissement || req.user?.arrondissement || 'Bafoussam 1er';
    const centre = a.centre || req.user?.centre || 'Kouogouo';
    const nomPereComplet = `${a.nom_pere || ''} ${a.prenom_pere || ''}`.trim();
    const nomMereComplet = `${a.nom_mere || ''} ${a.prenom_mere || ''}`.trim();
    const officierName = a.officier_etat_civil || `${req.user?.prenom || ''} ${req.user?.nom || ''}`.trim() || 'tchoffo daubrice';
    const secretaireName = a.secretaire_etat_civil || 'Marie Noelle';

    // ---- En-tête bilingue (2 colonnes : FR gauche / EN droite) ----
    const colGX = MARGE_G, colGW = 190;   // colonne française (gauche)
    const colDX = 260, colDW = 190;       // colonne anglaise (droite)

    doc.font(POLICE_MODELE).fontSize(12).fillColor(NOIR).text('REPUBLIQUE DU CAMEROUN', colGX, 17.4, { width: colGW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(12).text('REPUBLIC OF CAMEROON', colDX, 14.6, { width: colDW, align: 'center', lineBreak: false });

    doc.font(POLICE_MODELE_GRAS).fontSize(12).text('paix-travail-patrie', colGX, 34.6, { width: colGW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE_GRAS).fontSize(12).text('Peace-Work-Fatherland', colDX, 31.7, { width: colDW, align: 'center', lineBreak: false });

    doc.font(POLICE_MODELE).fontSize(12).text('REGION', colGX, 54.3, { width: colGW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(12).text('REGION', colDX, 51.4, { width: colDW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(12).fillColor(BLEU).text(region, colGX, 74.1, { width: colGW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(12).fillColor(BLEU).text(regionEnAnglais(region), colDX, 74.1, { width: colDW, align: 'center', lineBreak: false });
    tirets(doc, colGX, 82.6, colGW, 12);
    tirets(doc, colDX, 79.8, colDW, 12);

    doc.font(POLICE_MODELE).fontSize(12).fillColor(NOIR).text('DEPARTEMENT', colGX, 96.8, { width: colGW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(12).text('DIVISION', colDX, 93.9, { width: colDW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(12).fillColor(BLEU).text(departement, colGX, 116.6, { width: colGW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(12).fillColor(BLEU).text(departement, colDX, 116.6, { width: colDW, align: 'center', lineBreak: false });
    tirets(doc, colGX, 125.1, colGW, 12);
    tirets(doc, colDX, 122.3, colDW, 12);

    doc.font(POLICE_MODELE).fontSize(12).fillColor(NOIR).text('ARRONDISSEMENT', colGX, 139.3, { width: colGW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(12).text('SUBDIVISION', colDX, 136.5, { width: colDW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(12).fillColor(BLEU).text(arrondissement, colGX, 159.1, { width: colGW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(12).fillColor(BLEU).text(arrondissement, colDX, 159.1, { width: colDW, align: 'center', lineBreak: false });
    tirets(doc, colGX, 167.6, colGW, 12);
    tirets(doc, colDX, 164.8, colDW, 12);

    // ---- CENTRE D'ETAT CIVIL / CIVIL STATUS REGISTRATION CENTRE ----
    T(doc, "CENTRE D'ETAT CIVIL", 55.9, 195.7, POLICE_MODELE_GRAS, 13, NOIR);
    T(doc, "/ CIVIL STATUS REGISTRATION CENTRE", 197.9, 195.5, POLICE_MODELE, 13, NOIR);

    T(doc, 'de ', MARGE_G, 213.2, POLICE_MODELE_GRAS, 12, NOIR);
    T(doc, '- of', 51.0, 213.0, POLICE_MODELE, 12, NOIR);
    doc.font(POLICE_MODELE).fontSize(12).fillColor(BLEU).text(centre, 130, 213.0, { width: 300, lineBreak: false });
    pointilles(doc, 73.7, 434.0, 215.8, 12);

    T(doc, "Centre d'état civil de rattachement ", MARGE_G, 235.8, POLICE_MODELE_GRAS, 12, NOIR);
    T(doc, '(pour les centres secondaires) ', 229.6, 235.7, POLICE_MODELE, 12, NOIR);
    T(doc, 'Main Civil Status Registry of attachment ( for secondary civils status registry)', MARGE_G, 252.7, POLICE_MODELE, 12, NOIR);
    doc.font(POLICE_MODELE).fontSize(12).fillColor(BLEU).text(`commune d'arrondissement de ${arrondissement}`, MARGE_G, 269.7, { width: MARGE_D - MARGE_G, align: 'center', lineBreak: false });
    pointilles(doc, MARGE_G, 438.2, 278.2, 12);

    // ---- Titre principal ----
    T(doc, 'ACTE DE NAISSANCE', MARGE_G, 311.8, POLICE_MODELE_GRAS, 20, NOIR);
    T(doc, '/ BIRTH CERTIFICATE', 242.9, 311.5, POLICE_MODELE, 20, NOIR);
    T(doc, 'N° : ', 150.9, 340.6, POLICE_MODELE_GRAS, 19, NOIR);
    T(doc, a.numero_acte || a.id, 190.7, 340.3, POLICE_MODELE, 19, BLEU);
    T(doc, ' _ _ _ _ _ _ _ _ _ _ _', 170.9, 346.0, POLICE_MODELE, 19, NOIR);

    // ---- Identité de l'enfant ----
    champ(doc, { y: 380.0, xLabel: MARGE_G, labelFr: "Nom de l'enfant  :", xValue: 229.9, value: a.nom_enfant, xDotsDebut: 144.6 });
    T(doc, 'Surname of the child', MARGE_G, 400.1, POLICE_MODELE, 12, NOIR);

    champ(doc, { y: 416.8, xLabel: MARGE_G, labelFr: "Prénom de l'enfant  :", xValue: 222.3, value: ` ${a.prenom_enfant || ''}`, xDotsDebut: 153.8 });
    T(doc, 'Given name of the child', MARGE_G, 436.9, POLICE_MODELE, 12, NOIR);

    champ(doc, { y: 453.7, xLabel: MARGE_G, labelFr: 'Né le ', xLabelEn: 68.0, labelEn: '- Born on the :', xValue: 183.9, value: dateEnLettres(a.date_naissance), xDotsDebut: 87.1 });
    champ(doc, { y: 473.5, xLabel: MARGE_G, labelFr: 'A', xLabelEn: 51.0, labelEn: '- At :', xValue: 209.3, value: ` ${a.lieu_naissance || ''}`, xDotsDebut: 87.1 });
    champ(doc, { y: 493.4, xLabel: MARGE_G, labelFr: 'De sexe', xLabelEn: 87.9, labelEn: '- Sex :', xValue: 215.6, value: ` ${a.sexe_enfant || ''}`, xDotsDebut: 87.1 });

    // ---- Père ----
    champ(doc, { y: 513.2, xLabel: MARGE_G, labelFr: 'De', xLabelEn: 51.0, labelEn: '- Of :', xValue: 202.9, value: ` ${nomPereComplet}`, xDotsDebut: 87.1 });
    champ(doc, { y: 533.0, xLabel: MARGE_G, labelFr: 'Né à ', xLabelEn: 68.0, labelEn: '- Born at :', xValue: 222.9, value: ` ${a.lieu_naissance_pere || ''}`, xDotsDebut: 87.1 });
    champ(doc, { y: 552.9, xLabel: MARGE_G, labelFr: 'Le ', xLabelEn: 62.4, labelEn: '- On the :', xValue: 142.6, value: dateEnLettres(a.date_naissance_pere), xDotsDebut: 83.7 });
    champ(doc, { y: 572.7, xLabel: MARGE_G, labelFr: 'Domicilliée à', xLabelEn: 116.2, labelEn: '- Resident at :', xValue: 225.3, value: ` ${a.domicile_pere || ''}`, xDotsDebut: 83.7 });
    champ(doc, { y: 592.6, xLabel: MARGE_G, labelFr: 'Profession', xLabelEn: 116.2, labelEn: '- Occupation :', xValue: 201.3, value: ` ${a.profession_pere || ''}`, xDotsDebut: 77.1 });
    champ(doc, { y: 612.4, xLabel: MARGE_G, labelFr: 'Nationalité', xLabelEn: 116.2, labelEn: '- Nationality :', xValue: 201.3, value: ` ${a.nationalite_pere || ''}`, xDotsDebut: 63.7 });
    champ(doc, { y: 632.3, xLabel: MARGE_G, labelFr: 'Document de référence', xLabelEn: 187.1, labelEn: '- Reference document :', xValue: 350.0, value: ` ${a.cni_pere || ''}`, xDotsDebut: 63.7 });
    T(doc, "(Numero de la Carte Nationale d'identié, ou references de l'acte de naissance, ou", MARGE_G, 649.5, POLICE_MODELE, 12, NOIR);
    T(doc, ' reference du document prouvant la nationalité)', MARGE_G, 663.7, POLICE_MODELE, 12, NOIR);

    // ---- Mère ----
    champ(doc, { y: 680.4, xLabel: MARGE_G, labelFr: 'Et de', xLabelEn: 73.7, labelEn: '- Of :', xValue: 197.6, value: ` ${nomMereComplet}`, xDotsDebut: 60.4 });
    champ(doc, { y: 700.3, xLabel: MARGE_G, labelFr: 'Né à ', xLabelEn: 68.0, labelEn: '- Born at :', xValue: 222.9, value: ` ${a.lieu_naissance_mere || ''}`, xDotsDebut: 67.1 });
    champ(doc, { y: 720.1, xLabel: MARGE_G, labelFr: 'Le ', xLabelEn: 62.4, labelEn: '- On the :', xValue: 213.6, value: dateEnLettres(a.date_naissance_mere), xDotsDebut: 83.7 });
    champ(doc, { y: 740.0, xLabel: MARGE_G, labelFr: 'Domicilliée à', xLabelEn: 116.2, labelEn: '- Resident at :', xValue: 201.3, value: ` ${a.domicile_mere || ''}`, xDotsDebut: 63.7 });
    champ(doc, { y: 759.8, xLabel: MARGE_G, labelFr: 'Profession', xLabelEn: 116.2, labelEn: '- Occupation :', xValue: 201.3, value: ` ${a.profession_mere || ''}`, xDotsDebut: 60.4 });
    champ(doc, { y: 779.7, xLabel: MARGE_G, labelFr: 'Nationalité', xLabelEn: 116.2, labelEn: '- Nationality :', xValue: 201.3, value: ` ${a.nationalite_mere || ''}`, xDotsDebut: 67.1 });
    champ(doc, { y: 799.5, xLabel: MARGE_G, labelFr: 'Document de référence', xLabelEn: 187.1, labelEn: '- Reference document :', xValue: 350.0, value: ` ${a.cni_mere || ''}`, xDotsDebut: 80.4 });
    T(doc, "(Numero de la Carte Nationale d'identié, ou references de l'acte de naissance, ou", MARGE_G, 816.8, POLICE_MODELE, 12, NOIR);
    T(doc, ' reference du document prouvant la nationalité)', MARGE_G, 830.9, POLICE_MODELE, 12, NOIR);

    // ---- Déclaration ----
    champ(doc, { y: 853.4, xLabel: MARGE_G, labelFr: 'Dressé le', xLabelEn: 107.7, labelEn: '- Draw up on the :', xValue: 229.6, value: dateEnLettres(a.date_enregistrement), xDotsDebut: 80.4 });

    T(doc, 'Sur la déclaration de', MARGE_G, 873.2, POLICE_MODELE_GRAS, 13, NOIR);
    T(doc, '- In accordance with the declaration of :', 170.1, 873.0, POLICE_MODELE, 13, NOIR);
    pointilles(doc, 103.8, MARGE_D, 875.9, 13);
    doc.font(POLICE_MODELE).fontSize(12).fillColor(BLEU).text(
      ` Naissance N° :${a.numero_declaration || a.id} du ${a.cabinet_naissance || 'cabinet de soins etoile'}`,
      MARGE_G, 893.3, { lineBreak: false }
    );
    pointilles(doc, 33.7, MARGE_D, 896.1, 12);

    T(doc, 'Lesquels ont certifié la sincerité de la présente déclaration , ', MARGE_G, 912.9, POLICE_MODELE_GRAS, 13, NOIR);
    T(doc, 'Who attested to the truth of this declaration,', MARGE_G, 930.2, POLICE_MODELE, 12, NOIR);

    // ---- Signatures & Officier ----
    T(doc, 'Par nous  ', MARGE_G, 952.6, POLICE_MODELE_GRAS, 13, NOIR);
    T(doc, '- By Us :', 96.4, 952.4, POLICE_MODELE, 13, NOIR);
    T(doc, officierName, 198.3, 952.8, POLICE_MODELE, 12, BLEU);
    pointilles(doc, 73.7, 407.3, 955.7, 12);
    T(doc, 'officier', 410.7, 955.8, POLICE_MODELE_GRAS, 12, NOIR);
    T(doc, "d'état civil", MARGE_G, 970.0, POLICE_MODELE_GRAS, 12, NOIR);
    T(doc, '- Civil Status Register', 96.4, 969.8, POLICE_MODELE, 12, NOIR);

    T(doc, 'Assité de', MARGE_G, 992.3, POLICE_MODELE_GRAS, 13, NOIR);
    T(doc, '- In the presence  of :', 96.4, 992.1, POLICE_MODELE, 13, NOIR);
    T(doc, secretaireName, 243.8, 992.5, POLICE_MODELE, 12, BLEU);
    pointilles(doc, 73.7, 394.0, 995.4, 12);
    T(doc, 'Secretaire', 392.7, 995.5, POLICE_MODELE_GRAS, 12, NOIR);
    T(doc, "d'état civil", MARGE_G, 1009.7, POLICE_MODELE_GRAS, 12, NOIR);
    T(doc, '- Secretary', 96.4, 1009.5, POLICE_MODELE, 12, NOIR);

    // Ligne "Le - On the :" finale, indentée
    T(doc, 'Le', 102.1, 1038.0, POLICE_MODELE_GRAS, 12, NOIR);
    doc.font(POLICE_MODELE).fontSize(12).fillColor(NOIR).text('- On the :', 127.6, 1037.9, { lineBreak: false });
    const finLabelW = doc.widthOfString('- On the :');
    T(doc, dateEnLettres(a.date_enregistrement), 127.6 + finLabelW, 1037.9, POLICE_MODELE, 12, BLEU);
    pointilles(doc, 60.4, MARGE_D, 1040.7, 12);

    // ---- Bloc de bas de page (Secrétariat & Signature) ----
    T(doc, 'Le', MARGE_G, 1084.2, POLICE_MODELE_GRAS, 10, NOIR);
    T(doc, "Sécretariat d'état civil", 48.2, 1084.1, POLICE_MODELE, 10, NOIR);
    T(doc, 'Secretary', 73.7, 1101.1, POLICE_MODELE, 10, NOIR);

    T(doc, "Signature de l'officier d'état civil", 283.7, 1089.9, POLICE_MODELE_GRAS, 10, NOIR);
    T(doc, 'Signature of civil status Registrer', 287.9, 1106.8, POLICE_MODELE, 10, NOIR);

    await appendQrPage(doc, 'naissance', a.id);
    doc.end();
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Erreur lors de la génération du PDF.' });
    }
  }
};

// ---------------------------------------------------------------------------
// Autres fonctions (inchangées)
// ---------------------------------------------------------------------------

exports.copieNaissance = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM naissance WHERE id_auto = ? OR id = ?', [req.params.id, req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Acte introuvable.' });
    const a = rows[0];

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename=copie_litterale_naissance_${a.id}.pdf`);

    const doc = new PDFDocument({ size: 'A4', margin: 50 });
    doc.pipe(res);

    header(doc, 'COPIE LITTÉRALE — ACTE DE NAISSANCE', `N° de Bulletin : ${a.id}`);

    let y = doc.y + 10;
    doc.font('Helvetica-Bold').fontSize(11).fillColor(NAVY).text('ENFANT', 50, y);
    y = twoCols(doc, [
      ['Nom', a.nom_enfant, 'Prénom', a.prenom_enfant],
      ['Date de naissance', a.date_naissance, 'Heure', a.heure_naissance],
      ['Lieu de naissance', a.lieu_naissance, 'Sexe', a.sexe_enfant],
      ['Cabinet / Centre', a.cabinet_naissance, '', ''],
    ], y + 20);

    doc.font('Helvetica-Bold').fontSize(11).fillColor(NAVY).text('PÈRE', 50, y);
    y = twoCols(doc, [
      ['Nom', a.nom_pere, 'Prénom', a.prenom_pere],
      ['Profession', a.profession_pere, 'CNI', a.cni_pere],
      ['Date de naissance', a.date_naissance_pere, 'Lieu de naissance', a.lieu_naissance_pere],
      ['Nationalité', a.nationalite_pere, 'Domicile', a.domicile_pere],
    ], y + 20);

    doc.font('Helvetica-Bold').fontSize(11).fillColor(NAVY).text('MÈRE', 50, y);
    y = twoCols(doc, [
      ['Nom', a.nom_mere, 'Prénom', a.prenom_mere],
      ['Profession', a.profession_mere, 'CNI', a.cni_mere],
      ['Date de naissance', a.date_naissance_mere, 'Lieu de naissance', a.lieu_naissance_mere],
      ['Nationalité', a.nationalite_mere, 'Domicile', a.domicile_mere],
    ], y + 20);

    doc.font('Helvetica-Bold').fontSize(11).fillColor(NAVY).text('TÉMOINS', 50, y);
    y = twoCols(doc, [
      ['Témoin 1', `${a.prenom_temoin1 || ''} ${a.nom_temoin1 || ''}`.trim(), 'Profession', a.profession_temoin1],
      ['Témoin 2', `${a.prenom_temoin2 || ''} ${a.nom_temoin2 || ''}`.trim() || '—', 'Profession', a.profession_temoin2 || '—'],
    ], y + 20);

    footer(doc, a.officier_etat_civil);
    await appendQrPage(doc, 'naissance', a.id);
    doc.end();
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Erreur lors de la génération du PDF.' });
    }
  }
};



function makeSimplePdf(table, title) {
  return async (req, res) => {
    try {
      const [rows] = await pool.query(`SELECT * FROM ${table} WHERE id_auto = ? OR id = ?`, [req.params.id, req.params.id]);
      if (rows.length === 0) return res.status(404).json({ success: false, message: 'Acte introuvable.' });
      const a = rows[0];

      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename=${table}_${a.id}.pdf`);

      const doc = new PDFDocument({ size: 'A4', margin: 50 });
      doc.pipe(res);
      header(doc, title, `N° : ${a.id}`);

      let y = doc.y + 10;
      const entries = Object.entries(a).filter(([k]) => !['id_auto', 'created_at', 'updated_at'].includes(k));
      const rowsPairs = [];
      for (let i = 0; i < entries.length; i += 2) {
        rowsPairs.push([
          entries[i][0], entries[i][1],
          entries[i + 1] ? entries[i + 1][0] : '', entries[i + 1] ? entries[i + 1][1] : '',
        ]);
      }
      twoCols(doc, rowsPairs, y);
      footer(doc, a.officier_etat_civil);
      await appendQrPage(doc, table, a.id);
      doc.end();
    } catch (err) {
      console.error(err);
      if (!res.headersSent) {
        res.status(500).json({ success: false, message: 'Erreur lors de la génération du PDF.' });
      }
    }
  };
}

exports.acteDeces = makeSimplePdf('deces', "ACTE DE DÉCÈS");
exports.acteDivorce = makeSimplePdf('divorce', 'ACTE DE DIVORCE');
