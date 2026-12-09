const { pool } = require('../config/db');

// Crée une notification pour un destinataire précis.
async function notifyOne(destinataire_type, destinataire_id, { sous_centre_id, titre, message, type_acte, acte_id }) {
  await pool.query(
    `INSERT INTO notification (destinataire_type, destinataire_id, sous_centre_id, titre, message, type_acte, acte_id)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [destinataire_type, destinataire_id, sous_centre_id || null, titre, message, type_acte || null, acte_id ? String(acte_id) : null]
  );
}

// Notifie TOUS les officiers d'un sous-centre donné — utilisé quand une
// secrétaire enregistre un nouvel acte : "Acte envoyé avec succès et en
// attente de validation" côté secrétaire, et notification "temps réel"
// (récupérée par sondage périodique côté front, voir NotificationBell.jsx)
// côté officier(s) du même sous-centre.
async function notifyOfficiersDuSousCentre(sousCentreId, { titre, message, type_acte, acte_id }) {
  if (!sousCentreId) return;
  try {
    const [officiers] = await pool.query('SELECT idOFF FROM officier WHERE sous_centre_id = ?', [sousCentreId]);
    for (const o of officiers) {
      await notifyOne('officier', o.idOFF, { sous_centre_id: sousCentreId, titre, message, type_acte, acte_id });
    }
  } catch (err) {
    console.error('❌ Erreur notification officiers :', err.message);
  }
}

// Notifie la secrétaire auteure d'un acte lorsqu'il est validé ou rejeté.
async function notifySecretaire(secretaireId, { sous_centre_id, titre, message, type_acte, acte_id }) {
  if (!secretaireId) return;
  try {
    await notifyOne('secretaire', secretaireId, { sous_centre_id, titre, message, type_acte, acte_id });
  } catch (err) {
    console.error('❌ Erreur notification secrétaire :', err.message);
  }
}

module.exports = { notifyOne, notifyOfficiersDuSousCentre, notifySecretaire };
