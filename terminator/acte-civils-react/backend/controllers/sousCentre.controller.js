const { pool } = require('../config/db');
const { logActivite } = require('../utils/journal');

// GET /api/sous-centres — liste des sous-centres créés par l'administrateur connecté
exports.list = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT sc.*,
              (SELECT COUNT(*) FROM officier o WHERE o.sous_centre_id = sc.id) AS nb_officiers,
              (SELECT COUNT(*) FROM secretaire s WHERE s.sous_centre_id = sc.id) AS nb_secretaires
       FROM sous_centre sc WHERE sc.admin_id = ? ORDER BY sc.id DESC`,
      [req.user.id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération des sous-centres.' });
  }
};

exports.getOne = async (req, res) => {
  try {
    const [rows] = await pool.query('SELECT * FROM sous_centre WHERE id = ? AND admin_id = ?', [req.params.id, req.user.id]);
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Sous-centre introuvable.' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// POST /api/sous-centres — création. Le centre de rattachement est
// automatiquement celui de l'administrateur connecté.
exports.create = async (req, res) => {
  try {
    const { nom, region, departement, arrondissement } = req.body;
    if (!nom || !region || !departement || !arrondissement) {
      return res.status(400).json({ success: false, message: 'Nom, région, département et arrondissement sont obligatoires.' });
    }
    if (!req.user.centre) {
      return res.status(400).json({
        success: false,
        message: "Vous devez d'abord renseigner votre propre centre d'état civil de rattachement (Mon profil) avant de créer un sous-centre.",
      });
    }

    const [result] = await pool.query(
      `INSERT INTO sous_centre (nom, region, departement, arrondissement, centre_rattachement, admin_id)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [nom, region, departement, arrondissement, req.user.centre, req.user.id]
    );

    await logActivite(req, 'creation', { details: `Création du sous-centre "${nom}".` });

    res.status(201).json({ success: true, message: 'Sous-centre créé avec succès.', id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors de la création du sous-centre.' });
  }
};

exports.update = async (req, res) => {
  try {
    const { nom, region, departement, arrondissement } = req.body;
    const [check] = await pool.query('SELECT id FROM sous_centre WHERE id = ? AND admin_id = ?', [req.params.id, req.user.id]);
    if (check.length === 0) return res.status(404).json({ success: false, message: 'Sous-centre introuvable.' });

    await pool.query(
      'UPDATE sous_centre SET nom = ?, region = ?, departement = ?, arrondissement = ? WHERE id = ?',
      [nom, region, departement, arrondissement, req.params.id]
    );

    // Resynchronise la localisation affichée sur les officiers de ce sous-centre
    await pool.query(
      'UPDATE officier SET region = ?, departement = ?, arrondissement = ? WHERE sous_centre_id = ?',
      [region, departement, arrondissement, req.params.id]
    );

    await logActivite(req, 'modification', { details: `Modification du sous-centre "${nom}".` });

    res.json({ success: true, message: 'Sous-centre mis à jour.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors de la mise à jour.' });
  }
};

exports.remove = async (req, res) => {
  try {
    const [check] = await pool.query('SELECT id, nom FROM sous_centre WHERE id = ? AND admin_id = ?', [req.params.id, req.user.id]);
    if (check.length === 0) return res.status(404).json({ success: false, message: 'Sous-centre introuvable.' });

    const [[{ total }]] = await pool.query(
      `SELECT
        (SELECT COUNT(*) FROM officier WHERE sous_centre_id = ?) +
        (SELECT COUNT(*) FROM secretaire WHERE sous_centre_id = ?) AS total`,
      [req.params.id, req.params.id]
    );
    if (total > 0) {
      return res.status(409).json({
        success: false,
        message: 'Impossible de supprimer ce sous-centre : des officiers ou secrétaires y sont encore affectés. Réaffectez-les ou supprimez-les d\'abord.',
      });
    }

    await pool.query('DELETE FROM sous_centre WHERE id = ?', [req.params.id]);
    await logActivite(req, 'suppression', { details: `Suppression du sous-centre "${check[0].nom}".` });
    res.json({ success: true, message: 'Sous-centre supprimé.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors de la suppression.' });
  }
};

// GET /api/sous-centres/:id/officiers — officiers affectés à ce sous-centre
exports.listOfficiers = async (req, res) => {
  try {
    const [check] = await pool.query('SELECT id FROM sous_centre WHERE id = ? AND admin_id = ?', [req.params.id, req.user.id]);
    if (check.length === 0) return res.status(404).json({ success: false, message: 'Sous-centre introuvable.' });
    const [rows] = await pool.query(
      'SELECT idOFF, nom, prenom, email, telephone, profil, photo FROM officier WHERE sous_centre_id = ? ORDER BY nom',
      [req.params.id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// GET /api/sous-centres/:id/secretaires — secrétaires affectées à ce sous-centre
exports.listSecretaires = async (req, res) => {
  try {
    const [check] = await pool.query('SELECT id FROM sous_centre WHERE id = ? AND admin_id = ?', [req.params.id, req.user.id]);
    if (check.length === 0) return res.status(404).json({ success: false, message: 'Sous-centre introuvable.' });
    const [rows] = await pool.query(
      'SELECT idSEC, nom, prenom, email, telephone, photo FROM secretaire WHERE sous_centre_id = ? ORDER BY nom',
      [req.params.id]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// GET /api/sous-centres/search?q=... — PUBLIC (pas d'authentification),
// utilisé par l'écran de connexion pour qu'un officier/une secrétaire
// retrouve son sous-centre par une recherche, tous administrateurs confondus.
exports.publicSearch = async (req, res) => {
  try {
    const q = `%${req.query.q || ''}%`;
    const [rows] = await pool.query(
      `SELECT id, nom, region, departement, arrondissement, centre_rattachement
       FROM sous_centre
       WHERE nom LIKE ? OR region LIKE ? OR departement LIKE ? OR arrondissement LIKE ?
       ORDER BY nom LIMIT 20`,
      [q, q, q, q]
    );
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors de la recherche des sous-centres.' });
  }
};
