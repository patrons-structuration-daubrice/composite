const { pool } = require('../config/db');
const { fullName } = require('./officierInfo');

// Enregistre une opération dans le journal d'activité, pour la traçabilité
// demandée à l'administrateur (tous les sous-centres) et à l'officier (son
// propre sous-centre).
//
// req        : la requête Express en cours (pour connaître l'auteur connecté)
// action     : 'creation' | 'modification' | 'suppression' | 'validation' |
//              'rejet' | 'impression' | 'connexion' | ...
// options    : { type_acte, acte_id, sous_centre_id, details }
async function logActivite(req, action, options = {}) {
  try {
    if (!req.user) return;
    const auteur_type = req.user.role;
    const auteur_id = req.user.id;
    const auteur_nom = fullName(req.user.prenom, req.user.nom) || req.user.email || 'inconnu';
    const sous_centre_id = options.sous_centre_id ?? req.user.sous_centre_id ?? null;

    await pool.query(
      `INSERT INTO journal_activite
        (auteur_type, auteur_id, auteur_nom, action, type_acte, acte_id, sous_centre_id, details)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        auteur_type,
        auteur_id,
        auteur_nom,
        action,
        options.type_acte || null,
        options.acte_id ? String(options.acte_id) : null,
        sous_centre_id,
        options.details || null,
      ]
    );
  } catch (err) {
    // La journalisation ne doit jamais faire échouer l'opération principale
    console.error('❌ Erreur journalisation activité :', err.message);
  }
}

module.exports = { logActivite };
