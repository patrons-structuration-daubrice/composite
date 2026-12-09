const { pool } = require('../config/db');
const { evaluatePrint } = require('../middleware/souche');

// GET /api/souche — liste tous les actes imprimés/archivés, du plus récent au plus ancien
exports.list = async (req, res) => {
  try {
    const { type } = req.query;
    let sql = 'SELECT id, type_acte, acte_id, chemin_fichier, imprime_par, created_at FROM souche';
    const params = [];
    if (type) {
      sql += ' WHERE type_acte = ?';
      params.push(type);
    }
    sql += ' ORDER BY created_at DESC';
    const [rows] = await pool.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération de la souche.' });
  }
};

// GET /api/souche/verifier/:type/:id — vérifie SANS effet de bord si un acte
// peut être imprimé, pour permettre au frontend d'afficher un message clair
// avant d'ouvrir l'onglet PDF (au lieu de découvrir un blocage après coup).
exports.verifier = async (req, res) => {
  try {
    const { type, id } = req.params;
    const evaluation = await evaluatePrint(type, id);

    if (evaluation.status === 'not_found') {
      return res.status(404).json({ success: false, message: 'Acte introuvable.' });
    }
    if (evaluation.status === 'blocked') {
      return res.json({
        success: true,
        peutImprimer: false,
        message: "Cet acte a déjà été imprimé et archivé dans la souche. Modifiez l'acte avant de pouvoir l'imprimer à nouveau.",
        derniere_impression: evaluation.lastPrint,
      });
    }
    // 'new' ou 'replace' -> impression possible (avec remplacement silencieux de l'ancienne souche le cas échéant)
    return res.json({ success: true, peutImprimer: true, remplacement: evaluation.status === 'replace' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors de la vérification.' });
  }
};
