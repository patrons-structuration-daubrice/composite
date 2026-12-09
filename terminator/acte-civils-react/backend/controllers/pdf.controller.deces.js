const PDFDocument = require('pdfkit');
const { pool } = require('../config/db');
const { dateEnLettres } = require('../utils/frenchWords');
const { appendQrPage } = require('../utils/qrcode');

const BLEU = '#000063';
const NOIR = '#000000';
const POLICE_MODELE = 'Helvetica';
const POLICE_MODELE_GRAS = 'Helvetica-Bold';

// Dimensions exactes de la page du modèle
const PAGE_W = 481.89;
const PAGE_H = 1184.88;
const MARGE_G = 31.2;
const MARGE_D = 450.7;

function T(doc, str, x, y, font, size, color = NOIR) {
  if (str === undefined || str === null || str === '') return;
  doc.font(font).fontSize(size).fillColor(color).text(String(str), x, y, { lineBreak: false });
}

function pointilles(doc, x1, x2, y, size = 12, color = NOIR) {
  if (x2 <= x1) return;
  doc.font(POLICE_MODELE).fontSize(size).fillColor(color);
  const dotW = doc.widthOfString('.');
  const n = Math.max(0, Math.floor((x2 - x1) / dotW));
  if (n > 0) doc.text('.'.repeat(n), x1, y, { lineBreak: false });
}

function tirets(doc, x, y, width, size = 12, color = NOIR) {
  doc.font(POLICE_MODELE).fontSize(size).fillColor(color);
  const dashW = doc.widthOfString('-');
  const n = Math.max(0, Math.floor(width / dashW));
  doc.text('-'.repeat(n), x, y, { width, align: 'center', lineBreak: false });
}

const REGIONS_EN = {
  'adamaoua': 'Adamawa', 'centre': 'Center', 'est': 'East',
  'extreme-nord': 'Far North', 'extrême-nord': 'Far North',
  'littoral': 'Littoral', 'nord': 'North', 'nord-ouest': 'North West',
  'ouest': 'West', 'sud': 'South', 'sud-ouest': 'South West',
};

function regionEnAnglais(nomRegionFr) {
  if (!nomRegionFr) return '';
  const cle = nomRegionFr.trim().toLowerCase();
  return REGIONS_EN[cle] || nomRegionFr;
}

function champ(doc, opts) {
  const {
    y, xLabel, labelFr, xLabelEn, labelEn,
    xValue, value, xDotsDebut, xDotsFin = MARGE_D,
    sizeLabel = 12, sizeValue = 12,
    yValueOffset = 0.2, yDotsOffset = 3.0,
  } = opts;

  T(doc, labelFr, xLabel, y, POLICE_MODELE_GRAS, sizeLabel, NOIR);
  if (labelEn) T(doc, labelEn, xLabelEn, y, POLICE_MODELE, sizeLabel, NOIR);
  T(doc, value, xValue, y + yValueOffset, POLICE_MODELE, sizeValue, BLEU);
  pointilles(doc, xDotsDebut, xDotsFin, y + yDotsOffset, sizeValue, NOIR);
}

// ---------------------------------------------------------------------------
// GET /api/deces/:id/acte — Acte de Décès identique au modèle fourni
// ---------------------------------------------------------------------------
exports.acteDeces = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM deces WHERE id_auto = ? OR id = ?', [req.params.id, req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Acte de décès introuvable.' });
    const d = rows[0];

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename=acte_deces_${d.id}.pdf`);

    const doc = new PDFDocument({ size: [PAGE_W, PAGE_H], margin: 0 });
    doc.pipe(res);
    doc.fillColor(NOIR).strokeColor(NOIR);

    const region = d.region || req.user?.region || 'Centre';
    const departement = d.departement || req.user?.departement || 'Mbam et Inoubou';
    const arrondissement = d.arrondissement || req.user?.arrondissement || 'Bafia';
    const centre = d.centre || req.user?.centre || 'Bafia';
    const nomDefuntComplet = `${d.nom_defunt || ''} ${d.prenom_defunt || ''}`.trim();
    const nomDeclarantComplet = `${d.nom_proche || ''} ${d.prenom_proche || ''}`.trim();
    const nomTemoin1Complet = `${d.nom_temoin1 || ''} ${d.prenom_temoin1 || ''}`.trim();
    const nomTemoin2Complet = `${d.nom_temoin2 || ''} ${d.prenom_temoin2 || ''}`.trim();
    const officierName = d.officier_etat_civil || req.user?.nom || '';
    const secretaireName = d.secretaire_etat_civil || '';

    // ---- En-tête bilingue ----
    const colGX = MARGE_G, colGW = 190;
    const colDX = 260, colDW = 190;

    doc.font(POLICE_MODELE).fontSize(12).fillColor(NOIR).text('REPUBLIQUE DU CAMEROUN', colGX, 17.4, { width: colGW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(12).text('REPUBLIC OF CAMEROON', colDX, 14.6, { width: colDW, align: 'center', lineBreak: false });

    doc.font(POLICE_MODELE_GRAS).fontSize(11).text('Paix - Travail - Patrie', colGX, 32.6, { width: colGW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE_GRAS).fontSize(11).text('Peace - Work - Fatherland', colDX, 29.7, { width: colDW, align: 'center', lineBreak: false });

    doc.font(POLICE_MODELE).fontSize(11).text('REGION', colGX, 50.3, { width: colGW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(11).text('REGION', colDX, 47.4, { width: colDW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(12).fillColor(BLEU).text(region, colGX, 68.1, { width: colGW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(12).fillColor(BLEU).text(regionEnAnglais(region), colDX, 68.1, { width: colDW, align: 'center', lineBreak: false });
    tirets(doc, colGX, 78.6, colGW, 12);
    tirets(doc, colDX, 75.8, colDW, 12);

    doc.font(POLICE_MODELE).fontSize(11).fillColor(NOIR).text('DEPARTEMENT', colGX, 92.8, { width: colGW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(11).text('DIVISION', colDX, 89.9, { width: colDW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(12).fillColor(BLEU).text(departement, colGX, 110.6, { width: colGW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(12).fillColor(BLEU).text(departement, colDX, 110.6, { width: colDW, align: 'center', lineBreak: false });
    tirets(doc, colGX, 121.1, colGW, 12);
    tirets(doc, colDX, 118.3, colDW, 12);

    doc.font(POLICE_MODELE).fontSize(11).fillColor(NOIR).text('ARRONDISSEMENT', colGX, 135.3, { width: colGW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(11).text('SUBDIVISION', colDX, 132.5, { width: colDW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(12).fillColor(BLEU).text(arrondissement, colGX, 153.1, { width: colGW, align: 'center', lineBreak: false });
    doc.font(POLICE_MODELE).fontSize(12).fillColor(BLEU).text(arrondissement, colDX, 153.1, { width: colDW, align: 'center', lineBreak: false });
    tirets(doc, colGX, 163.6, colGW, 12);
    tirets(doc, colDX, 160.8, colDW, 12);

    // ---- Centre d'état civil ----
    T(doc, "CENTRE D'ETAT CIVIL", 55.9, 185.7, POLICE_MODELE_GRAS, 12, NOIR);
    T(doc, "/ CIVIL STATUS REGISTRATION CENTRE", 190.9, 185.5, POLICE_MODELE, 12, NOIR);

    T(doc, 'de - of', MARGE_G, 203.2, POLICE_MODELE_GRAS, 12, NOIR);
    doc.font(POLICE_MODELE).fontSize(12).fillColor(BLEU).text(centre, 110, 203.0, { width: 300, lineBreak: false });
    pointilles(doc, 73.7, 434.0, 205.8, 12);

    T(doc, "Centre d'état civil de rattachement ", MARGE_G, 223.8, POLICE_MODELE_GRAS, 11, NOIR);
    T(doc, '(pour les centres secondaires)', 210.6, 223.7, POLICE_MODELE, 11, NOIR);
    T(doc, 'Civil Status Registry of Attachment (for secondary civil registry)', MARGE_G, 238.7, POLICE_MODELE, 11, NOIR);
    doc.font(POLICE_MODELE).fontSize(12).fillColor(BLEU).text(d.centre_rattachement || '', MARGE_G, 253.7, { width: MARGE_D - MARGE_G, align: 'center', lineBreak: false });
    pointilles(doc, MARGE_G, 438.2, 258.2, 12);

    // ---- Titre Principal ----
    T(doc, 'ACTE DE DECES', MARGE_G, 290.8, POLICE_MODELE_GRAS, 19, NOIR);
    T(doc, '/ DEATH CERTIFICATE', 200.9, 290.5, POLICE_MODELE, 19, NOIR);
    T(doc, 'N° :', 150.9, 318.6, POLICE_MODELE_GRAS, 18, NOIR);
    T(doc, d.id || d.numero_acte, 190.7, 318.3, POLICE_MODELE, 18, BLEU);
    pointilles(doc, 185.0, 360.0, 324.0, 18);

    // ---- Champs du Défunt (Alignement Y exact) ----
    champ(doc, { y: 350.0, xLabel: MARGE_G, labelFr: "Nom du (de la) décédé(e) :", xValue: 200.0, value: d.nom_defunt, xDotsDebut: 180.0 });
    T(doc, 'Surname of deceased', MARGE_G, 364.0, POLICE_MODELE, 10, NOIR);

    champ(doc, { y: 382.0, xLabel: MARGE_G, labelFr: "Prénoms du (de la) décédé(e) :", xValue: 210.0, value: d.prenom_defunt, xDotsDebut: 195.0 });
    T(doc, 'Given name of deceased', MARGE_G, 396.0, POLICE_MODELE, 10, NOIR);

    champ(doc, { y: 414.0, xLabel: MARGE_G, labelFr: "Décédé(e) le", xValue: 120.0, value: dateEnLettres(d.date_deces), xDotsDebut: 105.0 });
    T(doc, 'Died on the .', MARGE_G, 428.0, POLICE_MODELE, 10, NOIR);

    champ(doc, { y: 444.0, xLabel: MARGE_G, labelFr: "A - At", xValue: 80.0, value: d.lieu_deces, xDotsDebut: 65.0 });

    champ(doc, { y: 468.0, xLabel: MARGE_G, labelFr: "M - Mr", xValue: 80.0, value: nomDefuntComplet, xDotsDebut: 65.0 });

    champ(doc, { y: 492.0, xLabel: MARGE_G, labelFr: "Né(e) le - Born on the", xValue: 165.0, value: dateEnLettres(d.date_naissance_defunt), xDotsDebut: 150.0 });

    champ(doc, { y: 516.0, xLabel: MARGE_G, labelFr: "A - At", xValue: 80.0, value: d.lieu_naissance_defunt || '', xDotsDebut: 65.0 });

    champ(doc, { y: 540.0, xLabel: MARGE_G, labelFr: "De sexe", xValue: 90.0, value: d.sexe_defunt, xDotsDebut: 75.0 });
    T(doc, 'Sex', MARGE_G, 552.0, POLICE_MODELE, 10, NOIR);

    champ(doc, { y: 568.0, xLabel: MARGE_G, labelFr: "Situation matrimoniale :", xValue: 160.0, value: d.situation_matrimoniale || '', xDotsDebut: 145.0 });
    T(doc, 'Marital status', MARGE_G, 580.0, POLICE_MODELE, 10, NOIR);

    champ(doc, { y: 596.0, xLabel: MARGE_G, labelFr: "Profession :", xValue: 100.0, value: d.profession_defunt || '', xDotsDebut: 85.0 });
    T(doc, 'Occupation', MARGE_G, 608.0, POLICE_MODELE, 10, NOIR);

    champ(doc, { y: 624.0, xLabel: MARGE_G, labelFr: "Domicilié(e) à", xValue: 120.0, value: d.domicile_defunt || '', xDotsDebut: 105.0 });
    T(doc, 'Resident at', MARGE_G, 636.0, POLICE_MODELE, 10, NOIR);

    champ(doc, { y: 652.0, xLabel: MARGE_G, labelFr: "Fils / fille de", xValue: 120.0, value: d.nom_pere_defunt || '', xDotsDebut: 100.0 });
    T(doc, 'Son / daughter of', MARGE_G, 664.0, POLICE_MODELE, 10, NOIR);

    champ(doc, { y: 678.0, xLabel: MARGE_G, labelFr: "Et de - And of", xValue: 120.0, value: d.nom_mere_defunt || '', xDotsDebut: 100.0 });

    // ---- Déclaration ----
    champ(doc, { y: 704.0, xLabel: MARGE_G, labelFr: "Dressé le", xValue: 100.0, value: dateEnLettres(d.date_enregistrement), xDotsDebut: 85.0 });
    T(doc, 'Drawn up on the', MARGE_G, 716.0, POLICE_MODELE, 10, NOIR);

    champ(doc, { y: 730.0, xLabel: MARGE_G, labelFr: "Sur la déclaration de", xValue: 160.0, value: d.type_declaration || '', xDotsDebut: 140.0 });
    T(doc, 'In accordance with the declaration of', MARGE_G, 742.0, POLICE_MODELE, 10, NOIR);

    // ---- Déclarant ----
    T(doc, "Déclarant - The Declarant", MARGE_G, 762.0, POLICE_MODELE_GRAS, 11, NOIR);

    champ(doc, { y: 778.0, xLabel: MARGE_G, labelFr: "Nom et prénoms :", xValue: 130.0, value: nomDeclarantComplet, xDotsDebut: 115.0 });
    T(doc, 'Name and Surname', MARGE_G, 790.0, POLICE_MODELE, 10, NOIR);

    champ(doc, { y: 804.0, xLabel: MARGE_G, labelFr: "Profession - Occupation :", xValue: 160.0, value: d.profession_proche, xDotsDebut: 145.0 });

    champ(doc, { y: 828.0, xLabel: MARGE_G, labelFr: "Qualité", xValue: 80.0, value: d.relation, xDotsDebut: 65.0 });
    T(doc, '(Chef de famille, parent du défunt, personne ayant eu connaissance certaine du', MARGE_G, 840.0, POLICE_MODELE, 8.5, NOIR);
    T(doc, 'décès, chef d\'établissement hospitalier ou pénitentiaire)', MARGE_G, 850.0, POLICE_MODELE, 8.5, NOIR);
    T(doc, 'Capacity (Head of the family, relative of the deceased, person who has had full', MARGE_G, 860.0, POLICE_MODELE, 8.5, NOIR);
    T(doc, 'knowledge of the death, head of the medical institution or of the prison)', MARGE_G, 870.0, POLICE_MODELE, 8.5, NOIR);

    // ---- Témoin 1 ----
    T(doc, "Premier témoin - First witness", MARGE_G, 888.0, POLICE_MODELE_GRAS, 11, NOIR);

    champ(doc, { y: 904.0, xLabel: MARGE_G, labelFr: "Nom et prénoms :", xValue: 130.0, value: nomTemoin1Complet, xDotsDebut: 115.0 });
    T(doc, 'Name and Surname', MARGE_G, 916.0, POLICE_MODELE, 10, NOIR);

    champ(doc, { y: 930.0, xLabel: MARGE_G, labelFr: "Profession - Occupation :", xValue: 160.0, value: d.profession_temoin1, xDotsDebut: 145.0 });

    champ(doc, { y: 954.0, xLabel: MARGE_G, labelFr: "Résidence - Place of residence :", xValue: 195.0, value: d.adresse_temoin1, xDotsDebut: 180.0 });

    // ---- Témoin 2 ----
    T(doc, "Deuxième témoin - Second witness", MARGE_G, 974.0, POLICE_MODELE_GRAS, 11, NOIR);

    champ(doc, { y: 990.0, xLabel: MARGE_G, labelFr: "Nom et prénoms :", xValue: 130.0, value: nomTemoin2Complet, xDotsDebut: 115.0 });
    T(doc, 'Name and Surname', MARGE_G, 1002.0, POLICE_MODELE, 10, NOIR);

    champ(doc, { y: 1016.0, xLabel: MARGE_G, labelFr: "Profession - Occupation :", xValue: 160.0, value: d.profession_temoin2, xDotsDebut: 145.0 });

    champ(doc, { y: 1040.0, xLabel: MARGE_G, labelFr: "Résidence - Place of residence :", xValue: 195.0, value: d.adresse_temoin2, xDotsDebut: 180.0 });

    // ---- Conclusion & Signatures ----
    T(doc, "Lesquels ont certifié la sincérité de la présente déclaration,", MARGE_G, 1060.0, POLICE_MODELE_GRAS, 10, NOIR);
    T(doc, "Who attested to the truth of this declaration,", MARGE_G, 1070.0, POLICE_MODELE, 10, NOIR);

    T(doc, "Par Nous,", MARGE_G, 1085.0, POLICE_MODELE_GRAS, 10, NOIR);
    T(doc, "By us,", MARGE_G, 1095.0, POLICE_MODELE, 10, NOIR);
    T(doc, officierName, 90.0, 1085.0, POLICE_MODELE, 10, BLEU);
    T(doc, "Officier", 380.0, 1085.0, POLICE_MODELE_GRAS, 10, NOIR);
    T(doc, "d'état civil - Civil Status Registrar", MARGE_G, 1105.0, POLICE_MODELE, 10, NOIR);

    T(doc, "Assisté de", MARGE_G, 1120.0, POLICE_MODELE_GRAS, 10, NOIR);
    T(doc, secretaireName, 90.0, 1120.0, POLICE_MODELE, 10, BLEU);
    T(doc, "Secrétaire", 380.0, 1120.0, POLICE_MODELE_GRAS, 10, NOIR);
    T(doc, "d'état civil - Secretary", MARGE_G, 1130.0, POLICE_MODELE, 10, NOIR);

    T(doc, "Le - On the", 100.0, 1145.0, POLICE_MODELE_GRAS, 10, NOIR);
    T(doc, dateEnLettres(d.date_enregistrement), 170.0, 1145.0, POLICE_MODELE, 10, BLEU);
    pointilles(doc, 160.0, MARGE_D, 1148.0, 10);

    T(doc, "Le Secrétaire d'état civil", MARGE_G, 1162.0, POLICE_MODELE_GRAS, 9, NOIR);
    T(doc, "Secretary", MARGE_G, 1172.0, POLICE_MODELE, 9, NOIR);

    T(doc, "Signature de l'Officier d'état civil", 280.0, 1162.0, POLICE_MODELE_GRAS, 9, NOIR);
    T(doc, "Signature of Civil Status Registrar", 280.0, 1172.0, POLICE_MODELE, 9, NOIR);

    await appendQrPage(doc, 'deces', d.id);
    doc.end();
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Erreur lors de la génération du PDF.' });
    }
  }
};