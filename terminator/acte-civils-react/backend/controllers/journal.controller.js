const { pool } = require('../config/db');

// GET /api/journal — listing des opérations pour la traçabilité.
//  - administrateur : toutes les opérations, sur tous ses sous-centres
//    (optionnellement filtrées par ?sous_centre_id=).
//  - officier : uniquement les opérations de son propre sous-centre.
//  - secrétaire : accès refusé (non prévu par le cahier des charges).
exports.list = async (req, res) => {
  try {
    if (req.user.role === 'secretaire') {
      return res.status(403).json({ success: false, message: 'Accès refusé.' });
    }

    let sql = `SELECT j.* FROM journal_activite j`;
    const params = [];
    const where = [];

    if (req.user.role === 'administrateur') {
      sql += ' LEFT JOIN sous_centre sc ON sc.id = j.sous_centre_id';
      where.push('(sc.admin_id = ? OR (j.sous_centre_id IS NULL AND j.auteur_type = "administrateur" AND j.auteur_id = ?))');
      params.push(req.user.id, req.user.id);
      if (req.query.sous_centre_id) {
        where.push('j.sous_centre_id = ?');
        params.push(req.query.sous_centre_id);
      }
    } else {
      where.push('j.sous_centre_id = ?');
      params.push(req.user.sous_centre_id || 0);
    }

    if (req.query.type_acte) {
      where.push('j.type_acte = ?');
      params.push(req.query.type_acte);
    }
    if (req.query.action) {
      where.push('j.action = ?');
      params.push(req.query.action);
    }

    if (where.length) sql += ' WHERE ' + where.join(' AND ');
    sql += ' ORDER BY j.created_at DESC LIMIT 500';

    const [rows] = await pool.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération du journal.' });
  }
};
