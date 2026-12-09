const PDFDocument = require('pdfkit');
const path = require('path');
const fs = require('fs');
const https = require('https');
const http = require('http');
const { pool } = require('../config/db');
const { dateEnLettres, dateFormateeFr } = require('../utils/frenchWords');
const { appendQrPage } = require('../utils/qrcode');

// Couleurs exactes reprises du gabarit original (TCPDF) :
// - texte fixe / labels : noir pur
// - données saisies      : bleu marine (0,0,99) -> #000063  (PAS du bleu pur #0000FF)
const COLOR_TEXT = '#000000';
const COLOR_BLUE = '#000063';

// Dossier racine du projet (parent du dossier /routes ou /controllers où vit ce fichier).
// La colonne BD "photo_maries" contient un chemin RELATIF (ex: "/uploads/xxx.png"),
// donc on le recolle ici. Ajuste si ton dossier uploads est ailleurs.
const UPLOADS_ROOT = path.join(__dirname, '..');

function fetchUrlBuffer(url) {
  return new Promise((resolve, reject) => {
    const lib = url.startsWith('https') ? https : http;
    lib.get(url, (resp) => {
      if (resp.statusCode !== 200) {
        resp.resume();
        return reject(new Error(`HTTP ${resp.statusCode} pour ${url}`));
      }
      const chunks = [];
      resp.on('data', (c) => chunks.push(c));
      resp.on('end', () => resolve(Buffer.concat(chunks)));
    }).on('error', reject);
  });
}

// Résout le champ photo_maries (BD) vers quelque chose que pdfkit sait afficher :
// - un Buffer (BLOB, base64, ou image téléchargée depuis une URL)
// - un chemin de fichier existant sur le disque
// Retourne null si rien n'est exploitable, et journalise TOUJOURS la raison (plus de catch silencieux).
async function loadPhotoSource(photoField) {
  if (!photoField) return null;
  if (Buffer.isBuffer(photoField)) return photoField;

  const str = String(photoField).trim();
  if (!str) return null;

  // Image encodée en base64 (data URI)
  if (/^data:image\//i.test(str)) {
    const base64 = str.split(',')[1] || '';
    return Buffer.from(base64, 'base64');
  }

  // URL absolue
  if (/^https?:\/\//i.test(str)) {
    try {
      return await fetchUrlBuffer(str);
    } catch (e) {
      console.error(`[acteMariage] Photo: échec de téléchargement depuis "${str}" — ${e.message}`);
      return null;
    }
  }

  // Chemin de fichier (relatif ou absolu), ex: "/uploads/1785959008832-q.png"
  const cleaned = str.replace(/^\/+/, '');
  const candidates = [
    path.isAbsolute(str) ? str : null,
    path.join(UPLOADS_ROOT, cleaned),
    path.join(UPLOADS_ROOT, 'public', cleaned),
    path.join(process.cwd(), cleaned),
  ].filter(Boolean);

  for (const p of candidates) {
    if (fs.existsSync(p)) return p;
  }

  console.error(`[acteMariage] Photo introuvable pour la valeur BD "${str}". Chemins testés :\n  - ${candidates.join('\n  - ')}`);
  return null;
}

exports.acteMariage = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM mariage WHERE id_auto = ? OR id = ?', [req.params.id, req.params.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Acte introuvable.' });
    const a = rows[0];

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename=acte_mariage_${a.id}.pdf`);

    // Résolution de la photo AVANT de démarrer le flux PDF (peut nécessiter un fetch réseau si URL)
    const photoSource = await loadPhotoSource(a.photo_maries);

    // Format EXACT du gabarit d'origine : 507.402 x 1502.362 pt (une seule page haute), marge 0
    // (toutes les positions ci-dessous sont des coordonnées absolues extraites du PDF de référence)
    const doc = new PDFDocument({ size: [507.402, 1502.362], margin: 0 });
    doc.pipe(res);

    // Petit helper pour ne pas répéter font/size/color/lineBreak à chaque appel
    const T = (text, x, y, size, bold, color) => {
      doc.font(bold ? 'Helvetica-Bold' : 'Helvetica')
         .fontSize(size)
         .fillColor(color || COLOR_TEXT)
         .text(String(text), x, y, { lineBreak: false });
    };

    // -------------------------------------------------------------------------
    // EN-TÊTE OFFICIEL BILINGUE & PHOTO
    // -------------------------------------------------------------------------
    T('REPUBLIQUE DU CAMEROUN', 31, 26, 12, false);
    T('REPUBLIC OF CAMEROON', 218, 26, 12, false);

    T('paix-travail-patrie', 58, 43, 12, true);
    T('Peace-Work-Fatherland', 225, 43, 12, true);

    T('REGION', 85, 63, 12, false);
    T('REGION', 258, 63, 12, false);

    T(a.region || req.user?.region || 'Ouest', 91, 83, 12, false, COLOR_BLUE);

    T('------------------------------', 45, 91, 12, false);
    T('----------------------------', 234, 91, 12, false);

    T('DEPARTEMENT', 65, 105, 12, false);
    T('DIVISION', 257, 105, 12, false);

    T(a.departement || req.user?.departement || 'Mifi', 98, 125, 12, false, COLOR_BLUE);

    T('-----------------------------', 51, 134, 12, false);
    T('-----------------------------', 234, 134, 12, false);

    T('ARRONDISSEMENT', 58, 148, 12, false);
    T('SUBDIVISION', 250, 148, 12, false);

    T(a.arrondissement || req.user?.arrondissement || 'Bafoussam 1er', 75, 168, 12, false, COLOR_BLUE);

    T('------------------------------', 51, 176, 12, false);
    T('------------------------------', 232, 176, 12, false);

    // Emplacement Photo (cadre exact 90 x 119 pt)
    const photoX = 390, photoY = 27, photoW = 90, photoH = 119;
    doc.rect(photoX, photoY, photoW, photoH).lineWidth(1).strokeColor('#000000').stroke();
    if (photoSource) {
      try {
        doc.image(photoSource, photoX + 2, photoY + 2, { fit: [photoW - 4, photoH - 4] });
      } catch (e) {
        console.error(`[acteMariage] Photo trouvée mais illisible par pdfkit (format non supporté ?) — ${e.message}`);
      }
    }

    // -------------------------------------------------------------------------
    // CENTRES D'ÉTAT CIVIL
    // -------------------------------------------------------------------------
    T("CENTRE D'ETAT CIVIL", 35, 204, 14, true);
    T("/ CIVIL STATUS REGISTRATION CENTRE", 192, 204, 14, false);

    T('de', 31, 222, 12, true);
    T('- of', 51, 221, 12, false);
    T(a.centre || req.user?.centre || 'Kouogouo', 226, 221, 12, false, COLOR_BLUE);
    T('.........................................................................................................................', 69, 224, 12, false);

    T("Centre d'état civil de rattachement", 31, 244, 12, true);
    T('(pour les centres secondaires)', 230, 244, 12, false);
    T('Main Civil Status Registry of attachment ( for secondary civils status registry)', 31, 261, 12, false);
    T(a.centre_rattachement || "commune d'arrondissement de Bafoussam 1er", 130, 278, 12, false, COLOR_BLUE);
    T('.....................................................................................................................................', 33, 287, 12, false);

    // -------------------------------------------------------------------------
    // TITRE PRINCIPAL ET NUMÉRO
    // -------------------------------------------------------------------------
    T('ACTE DE MARIAGE', 31, 320, 20, true);
    T('/ MARRIAGE CERTIFICATE', 222, 320, 20, false);

    T('N° :', 100, 351, 15, true);
    T('_ _ _ _ _ _ _ _ _ _', 122, 351, 15, false);
    T(a.id || '7', 130, 351, 15, false, COLOR_BLUE);
    T('_ _ _ _', 252, 351, 15, false);

    // -------------------------------------------------------------------------
    // CORPS DE L'ACTE — ÉPOUX / ÉPOUSE
    // -------------------------------------------------------------------------
    T('Mariage de', 31, 383, 12, true);
    T('- Marriage of :', 108, 383, 12, false);
    T(`${a.nom_epoux || ''} ${a.prenom_epoux || ''}`, 205, 383, 12, false, COLOR_BLUE);
    T('........................................................................................', 183, 386, 12, false);

    T('Et de', 31, 403, 12, true);
    T('- And of :', 71, 403, 12, false);
    T(`${a.nom_epouse || ''} ${a.prenom_epouse || ''}`, 128, 403, 12, false, COLOR_BLUE);
    T('............................................................................................................', 116, 406, 12, false);

    const dateLettres = a.date_mariage ? dateEnLettres(a.date_mariage) : 'six août deux mille vingt six';
    T('Le', 31, 423, 12, true);
    T('- On the :', 57, 423, 12, false);
    T(dateLettres, 116, 423, 12, false, COLOR_BLUE);
    T('................................................................................................................', 103, 426, 12, false);

    T('Devant nous ont comparu publiquement', 31, 443, 12, true);
    T('- Before us,appeared publicly :', 266, 443, 12, false);

    // ÉPOUX
    T('M.', 31, 460, 12, true);
    T('- Mr :', 57, 460, 12, false);
    T(`${a.nom_epoux || ''} ${a.prenom_epoux || ''}`, 91, 460, 12, false, COLOR_BLUE);
    T('.....................................................................................................................', 86, 462, 12, false);

    T('Né le', 31, 480, 12, true);
    T('- Born on the :', 65, 479, 12, false);
    T(a.date_naissance_epoux || '1999-08-20', 159, 479, 12, false, COLOR_BLUE);
    T(a.lieu_naissance_epoux || 'Bafoussam', 286, 479, 12, false, COLOR_BLUE);
    T('.............................. A -At .........................................................', 146, 482, 12, false);

    T('Profession', 31, 499, 12, true);
    T('- Occupation :', 116, 499, 12, false);
    T(a.profession_epoux || 'Etudiant', 205, 499, 12, false, COLOR_BLUE);
    T('...................................................................................', 199, 502, 12, false);

    T('Nationalité', 31, 519, 12, true);
    T('- Nationality :', 116, 519, 12, false);
    T(a.nationalite_epoux || 'Camerounaise', 205, 519, 12, false, COLOR_BLUE);
    T('.....................................................................................', 193, 522, 12, false);

    T('Document de référence', 31, 539, 12, true);
    T('- Reference document :', 187, 539, 12, false);
    T(`CNI N°- ${a.document_reference_epoux || '02540120365'}`, 356, 539, 12, false, COLOR_BLUE);
    T('..............................................', 323, 542, 12, false);

    T("(Numero de la Carte Nationale d'identié, ou references de l'acte de naissance, ou reference du document prouvant la nationalité)", 31, 558, 8, false);
    T('( National Identity Card Number,or references of the birth Certificate ,or Reference of the Document Attesting the Nationality)', 31, 572, 8, false);

    T('Domicilliée à', 31, 587, 12, true);
    T('- Resident at :', 116, 587, 12, false);
    T(a.residence_epoux || 'BAFOUSSAM', 218, 587, 12, false, COLOR_BLUE);
    T('....................................................................................', 196, 590, 12, false);

    T('Fils de :', 31, 607, 12, true);
    T(a.prenom_pere_epoux || 'Tene Fosso', 88, 607, 12, false, COLOR_BLUE);
    T(a.prenom_mere_epoux || 'HENRIETTE', 318, 607, 12, false, COLOR_BLUE);
    T("................................................Et de..............................................D'une part", 76, 610, 12, false);

    T('Son of', 31, 627, 12, false);
    T('And of', 236, 627, 12, false);
    T('On the one hand', 391, 627, 12, false);

    // ÉPOUSE
    T('et Mme', 31, 644, 12, true);
    T('- And Miss :', 73, 644, 12, false);
    T(`${a.nom_epouse || ''} ${a.prenom_epouse || ''}`, 142, 644, 12, false, COLOR_BLUE);
    T('.....................................................................................................................', 86, 647, 12, false);

    T('Né le', 31, 670, 12, true);
    T('- Born on the :', 65, 669, 12, false);
    T(a.date_naissance_epouse || '2000-08-08', 159, 669, 12, false, COLOR_BLUE);
    T(a.lieu_naissance_epouse || 'Bafoussam', 286, 669, 12, false, COLOR_BLUE);
    T('.............................. A -At .........................................................', 146, 672, 12, false);

    T('Profession', 31, 689, 12, true);
    T('- Occupation :', 116, 689, 12, false);
    T(a.profession_epouse || 'Etudiant', 205, 689, 12, false, COLOR_BLUE);
    T('...................................................................................', 199, 692, 12, false);

    T('Nationalité', 31, 709, 12, true);
    T('- Nationality :', 116, 709, 12, false);
    T(a.nationalite_epouse || 'Camerounaise', 205, 709, 12, false, COLOR_BLUE);
    T('.....................................................................................', 193, 712, 12, false);

    T('Document de référence', 31, 729, 12, true);
    T('- Reference document :', 187, 729, 12, false);
    T(`CNI N°- ${a.document_reference_epouse || '02540120365'}`, 356, 729, 12, false, COLOR_BLUE);
    T('..............................................', 323, 732, 12, false);

    T("(Numero de la Carte Nationale d'identié, ou references de l'acte de naissance, ou reference du document prouvant la nationalité)", 31, 748, 8, false);
    T('( National Identity Card Number,or references of the birth Certificate ,or Reference of the Document Attesting the Nationality)', 31, 762, 8, false);

    T('Domicilliée à', 31, 777, 12, true);
    T('- Resident at :', 116, 777, 12, false);
    T(a.residence_epouse || 'BAFOUSSAM', 218, 777, 12, false, COLOR_BLUE);
    T('....................................................................................', 196, 780, 12, false);

    T('Fille de :', 31, 797, 12, true);
    T(a.prenom_pere_epouse || 'FLAUBERT', 88, 797, 12, false, COLOR_BLUE);
    T(a.prenom_mere_epouse || 'EDVIGE', 317, 797, 12, false, COLOR_BLUE);
    T("................................................Et de..............................................D'autre part", 69, 800, 12, false);

    T('Son of', 31, 817, 12, false);
    T('And of', 236, 817, 12, false);
    T('On the other hand', 391, 817, 12, false);

    // -------------------------------------------------------------------------
    // RÉGIMES ET DÉCLARATIONS (CASES À COCHER)
    // -------------------------------------------------------------------------
    T('Les futurs époux déclarent que le régime des biens est', 31, 846, 11, true);
    T('(communauté ou séparation de biens)', 320, 846, 11, false);
    T('The bride and the bridegroom state that the matrimonial regime is: (separate or joint ownership of property)', 31, 860, 10, false);

    // Les 2 libellés sont TOUJOURS en bleu dans le gabarit d'origine (seule la case cochée porte le X)
    const isCommunaute = (a.regime_matrimonial || '').toLowerCase().includes('commun');
    const isSeparation = (a.regime_matrimonial || '').toLowerCase().includes('separat');
    doc.rect(85, 873, 14, 14).lineWidth(1).strokeColor(COLOR_TEXT).stroke();
    if (isCommunaute) T('X', 88, 875, 11, true, COLOR_BLUE);
    doc.rect(281, 873, 14, 14).lineWidth(1).strokeColor(COLOR_TEXT).stroke();
    if (isSeparation) T('X', 284, 875, 10, true, COLOR_BLUE);
    T('communauté(joint)', 102, 875, 11, false, COLOR_BLUE);
    T('séparation (separate )', 300, 875, 10, false, COLOR_BLUE);
    T('..........................................................................................................................', 35, 882, 13, false);

    T('Système matrimonial ( Polygamie ou monogamie)', 31, 911, 11, true);
    T('- type of marriage (polygamy or monogamy)', 286, 911, 11, false);

    const isPoly = (a.type_mariage || '').toLowerCase().includes('poly');
    const isMono = !isPoly;
    doc.rect(85, 924, 14, 14).lineWidth(1).strokeColor(COLOR_TEXT).stroke();
    if (isPoly) T('X', 88, 926, 11, true, COLOR_BLUE);
    doc.rect(281, 924, 14, 14).lineWidth(1).strokeColor(COLOR_TEXT).stroke();
    if (isMono) T('X', 284, 926, 10, true, COLOR_BLUE);
    T('Polygamie(polygamy)', 102, 926, 11, false, COLOR_BLUE);
    T('monogamie (monogamy )', 300, 926, 10, false, COLOR_BLUE);
    T('..........................................................................................................................', 35, 933, 13, false);

    T("Il n'a été caractérisé aucune opposition", 31, 962, 11, true);
    T('- No oppositions to marriage has been recorded. :', 234, 962, 11, false);
    T('...................................................................................................................................................', 27, 976, 11, false);

    T('Mr', 31, 993, 12, true);
    T('- Mr :', 55, 993, 12, false);
    T(a.nom_epoux || 'Menye Mba', 88, 993, 12, false, COLOR_BLUE);
    T('......................................Et Mme', 80, 996, 12, true);
    T('- and Miss :', 263, 993, 12, false);
    T(a.nom_epouse || 'dffdf', 354, 993, 12, false, COLOR_BLUE);
    T('..............................................', 323, 996, 12, true);

    // -------------------------------------------------------------------------
    // DÉCLARATION D'UNION
    // -------------------------------------------------------------------------
    T("ont déclaré l'un après l'autre vouloir se prendre pour époux et Nous avons prononcé", 31, 1024, 11, true);
    T('-Both declared they wish to be husband', 283, 1035, 11, false);
    T("au nom de la lois qu'ils sont unis par le mariage.", 31, 1036, 11, true);
    T('and wife and,in accordance with the law, We pronounce that they are united by the marriage', 34, 1050, 10, false);

    // -------------------------------------------------------------------------
    // TÉMOINS ET PARENTS
    // -------------------------------------------------------------------------
    T('En présence de', 31, 1070, 11, true);
    T('- In the presence of :', 122, 1069, 11, false);

    T('M. :', 31, 1095, 12, true);
    T(a.chef_famille_epoux || 'Tene Fosso', 88, 1095, 12, false, COLOR_BLUE);
    T(".................................................................Chef de famille de l'epoux ou son représentant", 71, 1098, 10, true);
    T('Mr', 33, 1115, 10, false);
    T('Head of the family of the husband or his representative', 233, 1115, 10, false);

    T('Et de M. :', 31, 1140, 12, true);
    T(a.chef_famille_epouse || 'FLAUBERT', 88, 1140, 12, false, COLOR_BLUE);
    T(".................................................................Chef de famille de l'epouse ou son représentant", 65, 1144, 10, true);
    T('and of Mr', 34, 1161, 10, false);
    T('Head of the family of the wife or his representative', 254, 1161, 10, false);

    T('qui consentent au mariage, et de', 31, 1189, 11, true);
    T('- who agree to the marriage and of :', 214, 1189, 11, false);

    T('M. :', 31, 1214, 12, true);
    T(a.temoin_epoux || 'Lucas de lucc', 88, 1214, 12, false, COLOR_BLUE);
    T("...............................................................................................................témoi de l'époux ,et de", 55, 1217, 10, true);
    T('Mr', 31, 1234, 10, false);
    T('witness of the husband, and of', 341, 1234, 10, false);

    T('M. :', 31, 1248, 12, true);
    T(a.temoin_epouse || 'Chacelin Rivaux', 88, 1248, 12, false, COLOR_BLUE);
    T(".........................................................................................................................témoi de l'épouse", 53, 1251, 10, true);
    T('Mr', 33, 1268, 10, false);
    T('witness of the wife.', 392, 1268, 10, false);

    // -------------------------------------------------------------------------
    // PIED DE PAGE : OFFICIER ET SIGNATURES
    // -------------------------------------------------------------------------
    T('Le présent a été dressé par Nous ,', 31, 1285, 12, true);
    T('- The certificate has been drawn by Us :', 231, 1284, 12, false);
    T('. . . . . . . . . .', 443, 1287, 12, false);

    T("Officier d'état civil", 266, 1305, 11, true);
    T('- Civil Status Registar', 367, 1305, 11, false);
    T('....................................................................', 31, 1307, 12, false);

    T('Assisté de :', 31, 1322, 12, true);
    T(a.secretaire_etat_civil || 'Marie Noelle', 116, 1321, 12, false, COLOR_BLUE);
    T(".....................................................................................................Secrétaire d'état civil", 93, 1325, 10, true);
    T('In the presence of', 28, 1342, 10, false);
    T('Secretary.', 431, 1342, 10, false);

    T('A', 82, 1358, 12, true);
    T('- A:', 102, 1358, 12, false);
    T(a.lieu_signature || 'Douala', 122, 1358, 12, false, COLOR_BLUE);
    T(a.date_signature || '2025-03-27', 309, 1358, 12, false, COLOR_BLUE);
    T('................................. Le -on the .............................', 115, 1361, 12, false);

    // Zones de signatures
    T('Signature des époux', 17, 1391, 8, true);
    T("Signature des témoins Signature de l'Officier d'état civil Signature du Secretaire d'état civil", 118, 1391, 8, true);
    T("Bride and bridegroom's signature Witnesses's signature Signature of Civil Status Register", 15, 1402, 8, false);
    T('Signature of Secretary', 361, 1402, 8, false);

    await appendQrPage(doc, 'mariage', a.id);
    doc.end();
  } catch (err) {
    console.error(err);
    if (!res.headersSent) {
      res.status(500).json({ success: false, message: 'Erreur lors de la génération du PDF.' });
    }
  }
};