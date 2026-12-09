const QRCode = require('qrcode');

// Encode le type + le numéro officiel de l'acte dans le QR code, sous une
// forme compacte et sans ambiguïté : "naissance:CMR-237-00001".
// C'est exactement cette chaîne que le frontend redécodera (voir
// frontend/src/components/ScanActeModal.jsx) pour appeler l'endpoint de
// recherche GET /api/lookup/acte/:type/:id.
function buildQrPayload(typeActe, acteId) {
  return `${typeActe}:${acteId}`;
}

// Génère un QR code en mémoire (Buffer PNG), directement utilisable par
// pdfkit via doc.image(buffer, ...).
async function generateQrBuffer(text, size = 300) {
  return QRCode.toBuffer(text, { type: 'png', margin: 1, width: size, errorCorrectionLevel: 'M' });
}

// Ajoute une page A4 supplémentaire À LA FIN du document PDF, dédiée au QR
// code. On n'incruste JAMAIS le QR dans la mise en page existante du
// certificat (les gabarits sont positionnés au pixel près sur un fond
// précis) : une page séparée élimine tout risque de chevauchement visuel,
// et un QR plus grand est de toute façon plus simple à scanner avec un
// téléphone.
//
//   doc      : instance PDFDocument déjà utilisée pour le certificat (on y
//              ajoute juste une page de plus avant doc.end())
//   typeActe : 'naissance' | 'mariage' | 'deces' | 'divorce'
//   acteId   : le numéro officiel de l'acte (ex: 'CMR-237-00001')
async function appendQrPage(doc, typeActe, acteId) {
  const payload = buildQrPayload(typeActe, acteId);
  const qrBuffer = await generateQrBuffer(payload, 320);

  doc.addPage({ size: 'A4', margin: 50 });

  doc.fontSize(14).font('Helvetica-Bold').fillColor('#14142b')
    .text('Vérification et pré-remplissage automatique', { align: 'center' });
  doc.moveDown(0.5);
  doc.fontSize(10).font('Helvetica').fillColor('#6b6b85')
    .text(
      "Ce code permet, lors d'une nouvelle déclaration, de scanner cet acte pour " +
      'pré-remplir automatiquement les informations de la personne concernée ' +
      '(à vérifier avant validation).',
      { align: 'center' }
    );
  doc.moveDown(2);

  const qrSize = 220;
  const x = (doc.page.width - qrSize) / 2;
  const y = doc.y;
  doc.image(qrBuffer, x, y, { width: qrSize, height: qrSize });

  doc.y = y + qrSize + 20;
  doc.fontSize(12).font('Helvetica-Bold').fillColor('#14142b')
    .text(acteId, { align: 'center' });
  doc.fontSize(9).font('Helvetica').fillColor('#6b6b85')
    .text(`Type d'acte : ${typeActe}`, { align: 'center' });
}

module.exports = { buildQrPayload, generateQrBuffer, appendQrPage };
