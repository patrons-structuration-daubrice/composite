const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { logActivite } = require('../utils/journal');

async function getOwnedSousCentre(sousCentreId, adminId) {
  const [rows] = await pool.query('SELECT * FROM sous_centre WHERE id = ? AND admin_id = ?', [sousCentreId, adminId]);
  return rows[0] || null;
}

// GET /api/secretaires — liste. Administrateur : toutes ses secrétaires,
// tous sous-centres confondus. Officier : uniquement celles de son sous-centre
// (utile pour voir qui déclare des actes dans son centre).
exports.list = async (req, res) => {
  try {
    let sql = `SELECT s.idSEC, s.nom, s.prenom, s.telephone, s.email, s.photo,
                      s.sous_centre_id, sc.nom AS sous_centre_nom
               FROM secretaire s LEFT JOIN sous_centre sc ON sc.id = s.sous_centre_id`;
    const params = [];
    if (req.user.role === 'administrateur') {
      sql += ' WHERE sc.admin_id = ?';
      params.push(req.user.id);
    } else if (req.user.role === 'officier') {
      sql += ' WHERE s.sous_centre_id = ?';
      params.push(req.user.sous_centre_id || 0);
    } else {
      return res.status(403).json({ success: false, message: 'Accès refusé.' });
    }
    sql += ' ORDER BY s.idSEC DESC';
    const [rows] = await pool.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération des secrétaires.' });
  }
};

exports.getOne = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT idSEC, nom, prenom, telephone, email, photo, sous_centre_id FROM secretaire WHERE idSEC = ?`,
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Secrétaire introuvable.' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// POST /api/secretaires — création par un administrateur (cf. "Éditer son
// compte : ajouter une secrétaire"). Doit être affectée à un sous-centre lui
// appartenant.
exports.create = async (req, res) => {
  try {
    const { nom, prenom, telephone, email, sous_centre_id, password } = req.body;
    if (!nom || !prenom || !email || !password || !sous_centre_id) {
      return res.status(400).json({ success: false, message: 'Nom, prénom, email, mot de passe et sous-centre sont obligatoires.' });
    }

    const sousCentre = await getOwnedSousCentre(sous_centre_id, req.user.id);
    if (!sousCentre) {
      return res.status(404).json({ success: false, message: "Sous-centre introuvable ou n'appartenant pas à votre compte." });
    }

    const [existing] = await pool.query('SELECT idSEC FROM secretaire WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'Une secrétaire existe déjà avec cet email.' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const photo = req.file ? `/uploads/${req.file.filename}` : null;

    const [result] = await pool.query(
      `INSERT INTO secretaire (nom, prenom, telephone, email, mot_de_passe, photo, sous_centre_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [nom, prenom, telephone || null, email, hashed, photo, sousCentre.id]
    );

    await logActivite(req, 'creation', { sous_centre_id: sousCentre.id, details: `Ajout de la secrétaire ${prenom} ${nom} sur le sous-centre "${sousCentre.nom}".` });

    res.status(201).json({ success: true, message: 'Secrétaire ajoutée avec succès.', id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Erreur serveur lors de la création de la secrétaire." });
  }
};

// PUT /api/secretaires/:id
exports.update = async (req, res) => {
  try {
    const { nom, prenom, telephone, email, sous_centre_id, password } = req.body;

    let scId = null;
    if (sous_centre_id) {
      const sousCentre = await getOwnedSousCentre(sous_centre_id, req.user.id);
      if (!sousCentre) {
        return res.status(404).json({ success: false, message: "Sous-centre introuvable ou n'appartenant pas à votre compte." });
      }
      scId = sousCentre.id;
    }

    let sql = 'UPDATE secretaire SET nom=?, prenom=?, telephone=?, email=?';
    const params = [nom, prenom, telephone || null, email];

    if (scId) {
      sql += ', sous_centre_id=?';
      params.push(scId);
    }
    if (password) {
      sql += ', mot_de_passe=?';
      params.push(await bcrypt.hash(password, 10));
    }
    if (req.file) {
      sql += ', photo=?';
      params.push(`/uploads/${req.file.filename}`);
    }
    sql += ' WHERE idSEC = ?';
    params.push(req.params.id);

    await pool.query(sql, params);
    await logActivite(req, 'modification', { sous_centre_id: scId, details: `Modification de la secrétaire ${prenom} ${nom}.` });
    res.json({ success: true, message: 'Secrétaire mise à jour.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors de la mise à jour.' });
  }
};

// DELETE /api/secretaires/:id (cf. "Éditer son compte : ...ou la supprimer")
exports.remove = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT s.nom, s.prenom, s.sous_centre_id FROM secretaire s
       JOIN sous_centre sc ON sc.id = s.sous_centre_id
       WHERE s.idSEC = ? AND sc.admin_id = ?`,
      [req.params.id, req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Secrétaire introuvable ou n'appartenant pas à votre compte." });
    }
    await pool.query('DELETE FROM secretaire WHERE idSEC = ?', [req.params.id]);
    await logActivite(req, 'suppression', { sous_centre_id: rows[0].sous_centre_id, details: `Suppression de la secrétaire ${rows[0].prenom} ${rows[0].nom}.` });
    res.json({ success: true, message: 'Secrétaire supprimée.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors de la suppression.' });
  }
};
