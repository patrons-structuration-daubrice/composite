const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { logActivite } = require('../utils/journal');

// Vérifie que le sous-centre appartient bien à l'administrateur connecté,
// et renvoie sa fiche (utilisée pour resynchroniser centre/departement/...).
async function getOwnedSousCentre(sousCentreId, adminId) {
  const [rows] = await pool.query('SELECT * FROM sous_centre WHERE id = ? AND admin_id = ?', [sousCentreId, adminId]);
  return rows[0] || null;
}

// GET /api/officiers — liste. Un administrateur ne voit que les officiers de
// ses propres sous-centres ; un officier ne voit que ses collègues du même
// sous-centre.
exports.list = async (req, res) => {
  try {
    let sql = `SELECT o.idOFF, o.nom, o.prenom, o.telephone, o.email, o.profil, o.photo,
                      o.sous_centre_id, sc.nom AS sous_centre_nom, o.centre, o.departement, o.arrondissement, o.region
               FROM officier o LEFT JOIN sous_centre sc ON sc.id = o.sous_centre_id`;
    const params = [];
    if (req.user.role === 'administrateur') {
      // Inclut aussi les officiers pas encore affectés à un sous-centre
      // (cas transitoire juste après la migration), pour que l'administrateur
      // puisse les retrouver et les affecter.
      sql += ' WHERE sc.admin_id = ? OR o.sous_centre_id IS NULL';
      params.push(req.user.id);
    } else {
      sql += ' WHERE o.sous_centre_id = ?';
      params.push(req.user.sous_centre_id || 0);
    }
    sql += ' ORDER BY o.idOFF DESC';
    const [rows] = await pool.query(sql, params);
    res.json({ success: true, data: rows });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors de la récupération des officiers.' });
  }
};

exports.getOne = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT idOFF, nom, prenom, telephone, email, profil, adresse, photo, sous_centre_id, centre, departement, arrondissement, region
       FROM officier WHERE idOFF = ?`,
      [req.params.id]
    );
    if (rows.length === 0) return res.status(404).json({ success: false, message: 'Officier introuvable.' });
    res.json({ success: true, data: rows[0] });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur serveur.' });
  }
};

// POST /api/officiers — création par un administrateur. L'officier DOIT être
// affecté à un sous-centre appartenant à cet administrateur ; la localisation
// (centre/departement/arrondissement/region) est automatiquement reprise de
// ce sous-centre.
exports.create = async (req, res) => {
  try {
    const { nom, prenom, telephone, profil, email, adresse, sous_centre_id, password } = req.body;
    if (!nom || !prenom || !email || !password || !sous_centre_id) {
      return res.status(400).json({ success: false, message: 'Nom, prénom, email, mot de passe et sous-centre sont obligatoires.' });
    }

    const sousCentre = await getOwnedSousCentre(sous_centre_id, req.user.id);
    if (!sousCentre) {
      return res.status(404).json({ success: false, message: "Sous-centre introuvable ou n'appartenant pas à votre compte." });
    }

    const [existing] = await pool.query('SELECT idOFF FROM officier WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'Un officier existe déjà avec cet email.' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const photo = req.file ? `/uploads/${req.file.filename}` : null;

    const [result] = await pool.query(
      `INSERT INTO officier
        (prenom, nom, telephone, profil, email, adresse, sous_centre_id, centre, departement, arrondissement, region, mot_de_passe, photo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        prenom, nom, telephone || null, profil || null, email, adresse || null,
        sousCentre.id, sousCentre.centre_rattachement, sousCentre.departement, sousCentre.arrondissement, sousCentre.region,
        hashed, photo,
      ]
    );

    await logActivite(req, 'creation', { sous_centre_id: sousCentre.id, details: `Création de l'officier ${prenom} ${nom} sur le sous-centre "${sousCentre.nom}".` });

    res.status(201).json({ success: true, message: 'Officier créé avec succès.', id: result.insertId });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Erreur serveur lors de la création de l'officier." });
  }
};

// PUT /api/officiers/:id — modification (dont réaffectation à un autre
// sous-centre du même administrateur).
exports.update = async (req, res) => {
  try {
    const { nom, prenom, telephone, profil, email, adresse, sous_centre_id, password } = req.body;

    let centre = null, departement = null, arrondissement = null, region = null, scId = null;
    if (sous_centre_id) {
      const sousCentre = await getOwnedSousCentre(sous_centre_id, req.user.id);
      if (!sousCentre) {
        return res.status(404).json({ success: false, message: "Sous-centre introuvable ou n'appartenant pas à votre compte." });
      }
      scId = sousCentre.id;
      centre = sousCentre.centre_rattachement;
      departement = sousCentre.departement;
      arrondissement = sousCentre.arrondissement;
      region = sousCentre.region;
    }

    let sql = `UPDATE officier SET nom=?, prenom=?, telephone=?, profil=?, email=?, adresse=?`;
    const params = [nom, prenom, telephone || null, profil || null, email, adresse || null];

    if (scId) {
      sql += ', sous_centre_id=?, centre=?, departement=?, arrondissement=?, region=?';
      params.push(scId, centre, departement, arrondissement, region);
    }
    if (password) {
      sql += ', mot_de_passe=?';
      params.push(await bcrypt.hash(password, 10));
    }
    if (req.file) {
      sql += ', photo=?';
      params.push(`/uploads/${req.file.filename}`);
    }
    sql += ' WHERE idOFF = ?';
    params.push(req.params.id);

    await pool.query(sql, params);
    await logActivite(req, 'modification', { sous_centre_id: scId, details: `Modification de l'officier ${prenom} ${nom}.` });
    res.json({ success: true, message: 'Officier mis à jour.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors de la mise à jour.' });
  }
};

// DELETE /api/officiers/:id
exports.remove = async (req, res) => {
  try {
    const [rows] = await pool.query(
      `SELECT o.nom, o.prenom, o.sous_centre_id FROM officier o
       JOIN sous_centre sc ON sc.id = o.sous_centre_id
       WHERE o.idOFF = ? AND sc.admin_id = ?`,
      [req.params.id, req.user.id]
    );
    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: "Officier introuvable ou n'appartenant pas à votre compte." });
    }
    await pool.query('DELETE FROM officier WHERE idOFF = ?', [req.params.id]);
    await logActivite(req, 'suppression', { sous_centre_id: rows[0].sous_centre_id, details: `Suppression de l'officier ${rows[0].prenom} ${rows[0].nom}.` });
    res.json({ success: true, message: 'Officier supprimé.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors de la suppression.' });
  }
};
