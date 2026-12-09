const { pool } = require('../config/db');

const ALLOWED_TYPES = ['naissance', 'mariage', 'deces', 'divorce'];

// Ne renvoie QUE les champs utiles au pré-remplissage d'un autre formulaire
// (jamais la fiche complète de l'acte, par prudence), et uniquement pour un
// acte déjà VALIDÉ par un officier — un acte encore en attente ou rejeté ne
// doit pas servir de source de vérité pour pré-remplir un autre acte.
function pickFields(type, r) {
  switch (type) {
    case 'naissance':
      return {
        prenom: r.prenom_enfant,
        nom: r.nom_enfant,
        sexe: r.sexe_enfant,
        date_naissance: r.date_naissance,
        lieu_naissance: r.lieu_naissance,
        // Utile en cascade : si on scanne l'acte de naissance d'un époux au
        // moment d'un mariage, ses parents sont déjà connus.
        prenom_pere: r.prenom_pere,
        nom_pere: r.nom_pere,
        prenom_mere: r.prenom_mere,
        nom_mere: r.nom_mere,
      };
    case 'mariage':
      return {
        prenom_epoux: r.prenom_epoux,
        nom_epoux: r.nom_epoux,
        prenom_epouse: r.prenom_epouse,
        nom_epouse: r.nom_epouse,
        date_mariage: r.date_mariage,
      };
    case 'deces':
      return {
        prenom: r.prenom_defunt,
        nom: r.nom_defunt,
        date_naissance: r.date_naissance_defunt,
        lieu_naissance: r.lieu_naissance_defunt,
      };
    case 'divorce':
      return {
        prenom_epoux: r.prenom_epoux,
        nom_epoux: r.nom_epoux,
        prenom_epouse: r.prenom_epouse,
        nom_epouse: r.nom_epouse,
      };
    default:
      return {};
  }
}

// GET /api/lookup/acte/:type/:id
// Utilisé par le frontend après avoir décodé un QR code (ou lu un numéro
// d'acte via OCR) sur la photo d'un acte existant, pour pré-remplir
// automatiquement le père/la mère/les témoins/les époux d'un nouveau
// formulaire. Toujours éditable ensuite par la secrétaire/l'officier avant
// validation.
exports.acte = async (req, res) => {
  try {
    const { type, id } = req.params;
    if (!ALLOWED_TYPES.includes(type)) {
      return res.status(400).json({ success: false, message: "Type d'acte inconnu." });
    }

    const [rows] = await pool.query(`SELECT * FROM ${type} WHERE id = ? AND statut = 'validee'`, [id]);
    if (rows.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Acte introuvable, ou pas encore validé par un officier (seul un acte validé peut être utilisé pour le pré-remplissage).",
      });
    }

    res.json({ success: true, type, id, data: pickFields(type, rows[0]) });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Erreur lors de la recherche de l'acte." });
  }
};
