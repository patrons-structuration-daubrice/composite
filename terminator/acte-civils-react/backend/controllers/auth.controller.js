const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { pool } = require('../config/db');
const { logActivite } = require('../utils/journal');

const COOKIE_OPTIONS = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 8 * 60 * 60 * 1000, // 8h
};

const ROLES = ['administrateur', 'officier', 'secretaire'];

function signToken(user) {
  return jwt.sign(user, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  });
}

// POST /api/auth/register — inscription Administrateur (équivalent login.php d'origine)
exports.register = async (req, res) => {
  try {
    const { nom, prenom, telephone, email, password, confirmPassword } = req.body;

    if (!nom || !prenom || !email || !password) {
      return res.status(400).json({ success: false, message: 'Tous les champs obligatoires doivent être renseignés.' });
    }
    if (password !== confirmPassword) {
      return res.status(400).json({ success: false, message: 'Les mots de passe ne correspondent pas.' });
    }

    const [existing] = await pool.query('SELECT idAD FROM admin WHERE email = ?', [email]);
    if (existing.length > 0) {
      return res.status(409).json({ success: false, message: 'Un compte existe déjà avec cet email.' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const photo = req.file ? `/uploads/${req.file.filename}` : null;

    const [result] = await pool.query(
      'INSERT INTO admin (prenom, nom, telephone, email, mot_de_passe, photo) VALUES (?, ?, ?, ?, ?, ?)',
      [prenom, nom, telephone || null, email, hashed, photo]
    );

    const user = { id: result.insertId, nom, prenom, email, role: 'administrateur', photo };
    const token = signToken(user);
    res.cookie('token', token, COOKIE_OPTIONS);
    return res.status(201).json({ success: true, message: 'Inscription réussie.', user });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: "Erreur serveur lors de l'inscription." });
  }
};

// POST /api/auth/login — Admin / Officier / Secrétaire, chacun avec son rôle
// choisi explicitement. Officier et secrétaire doivent en plus indiquer le
// sous-centre auquel ils appartiennent (recherché via GET /api/sous-centres/search).
exports.login = async (req, res) => {
  try {
    const { email, nom, password, role, sous_centre_id } = req.body;

    if (!role || !ROLES.includes(role)) {
      return res.status(400).json({ success: false, message: 'Veuillez sélectionner un rôle valide.' });
    }
    if (!password || (!email && !nom)) {
      return res.status(400).json({ success: false, message: 'Veuillez renseigner votre email et mot de passe.' });
    }
    if (role !== 'administrateur' && !sous_centre_id) {
      return res.status(400).json({ success: false, message: 'Veuillez sélectionner votre sous-centre.' });
    }

    const table = role === 'administrateur' ? 'admin' : role === 'officier' ? 'officier' : 'secretaire';
    const idField = role === 'administrateur' ? 'idAD' : role === 'officier' ? 'idOFF' : 'idSEC';

    const [rows] = await pool.query(
      `SELECT * FROM ${table} WHERE email = ? OR nom = ? LIMIT 1`,
      [email || '', nom || '']
    );

    if (rows.length === 0) {
      return res.status(401).json({ success: false, message: 'Aucun compte trouvé avec ces informations.' });
    }

    const account = rows[0];
    const match = await bcrypt.compare(password, account.mot_de_passe);
    if (!match) {
      return res.status(401).json({ success: false, message: 'Mot de passe incorrect.' });
    }

    let sousCentre = null;
    if (role !== 'administrateur') {
      if (String(account.sous_centre_id) !== String(sous_centre_id)) {
        return res.status(401).json({ success: false, message: "Ce compte n'appartient pas au sous-centre sélectionné." });
      }
      const [scRows] = await pool.query('SELECT * FROM sous_centre WHERE id = ?', [account.sous_centre_id]);
      if (scRows.length === 0) {
        return res.status(401).json({ success: false, message: "Le sous-centre rattaché à ce compte n'existe plus. Contactez votre administrateur." });
      }
      sousCentre = scRows[0];
    }

    const user = {
      id: account[idField],
      nom: account.nom,
      prenom: account.prenom,
      email: account.email,
      telephone: account.telephone,
      photo: account.photo,
      role,
      // Localisation : celle du sous-centre pour officier/secrétaire, celle
      // du compte pour l'administrateur.
      centre: sousCentre ? sousCentre.centre_rattachement : account.centre || null,
      departement: sousCentre ? sousCentre.departement : account.departement || null,
      arrondissement: sousCentre ? sousCentre.arrondissement : account.arrondissement || null,
      region: sousCentre ? sousCentre.region : account.region || null,
      sous_centre_id: sousCentre ? sousCentre.id : null,
      sous_centre_nom: sousCentre ? sousCentre.nom : null,
    };

    const token = signToken(user);
    res.cookie('token', token, COOKIE_OPTIONS);

    const reqForLog = { user };
    await logActivite(reqForLog, 'connexion', { details: `Connexion en tant que ${role}.` });

    return res.json({ success: true, message: 'Connexion réussie.', user });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ success: false, message: 'Erreur serveur lors de la connexion.' });
  }
};

// POST /api/auth/logout — équivalent logout.php
exports.logout = (req, res) => {
  res.clearCookie('token', COOKIE_OPTIONS);
  return res.json({ success: true, message: 'Déconnexion réussie.' });
};

// GET /api/auth/me — récupérer l'utilisateur connecté (remplace $_SESSION côté PHP)
exports.me = (req, res) => {
  return res.json({ success: true, user: req.user });
};

// PUT /api/auth/profile — un administrateur édite ses informations
// personnelles (nom, prénom, téléphone, email, photo), JAMAIS son mot de
// passe depuis cet écran (voir cahier des charges : "éditer ses infos sauf
// son mot de passe").
exports.updateProfile = async (req, res) => {
  try {
    if (req.user.role !== 'administrateur') {
      return res.status(403).json({ success: false, message: 'Seul un administrateur peut éditer son profil depuis cet écran.' });
    }
    const { nom, prenom, telephone, email } = req.body;
    if (!nom || !prenom || !email) {
      return res.status(400).json({ success: false, message: 'Nom, prénom et email sont obligatoires.' });
    }

    let sql = 'UPDATE admin SET nom = ?, prenom = ?, telephone = ?, email = ?';
    const params = [nom, prenom, telephone || null, email];
    if (req.file) {
      sql += ', photo = ?';
      params.push(`/uploads/${req.file.filename}`);
    }
    sql += ' WHERE idAD = ?';
    params.push(req.user.id);

    await pool.query(sql, params);

    const [rows] = await pool.query('SELECT * FROM admin WHERE idAD = ?', [req.user.id]);
    const account = rows[0];
    const user = {
      ...req.user,
      nom: account.nom,
      prenom: account.prenom,
      email: account.email,
      telephone: account.telephone,
      photo: account.photo,
      centre: account.centre,
      departement: account.departement,
      arrondissement: account.arrondissement,
      region: account.region,
    };
    const token = signToken(user);
    res.cookie('token', token, COOKIE_OPTIONS);

    await logActivite({ user }, 'modification', { details: 'Mise à jour du profil administrateur.' });

    res.json({ success: true, message: 'Profil mis à jour avec succès.', user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors de la mise à jour du profil.' });
  }
};

// PUT /api/auth/centre — un administrateur définit/modifie le centre d'état
// civil de rattachement principal (utilisé automatiquement comme
// "centre de rattachement" pour tout nouveau sous-centre qu'il crée).
exports.updateCentre = async (req, res) => {
  try {
    if (req.user.role !== 'administrateur') {
      return res.status(403).json({ success: false, message: 'Seul un administrateur peut définir son centre.' });
    }
    const { centre, departement, arrondissement, region } = req.body;
    if (!centre || !departement || !arrondissement || !region) {
      return res.status(400).json({ success: false, message: 'Centre, département, arrondissement et région sont obligatoires.' });
    }
    await pool.query(
      'UPDATE admin SET centre = ?, departement = ?, arrondissement = ?, region = ? WHERE idAD = ?',
      [centre, departement, arrondissement, region, req.user.id]
    );
    const user = { ...req.user, centre, departement, arrondissement, region };
    const token = signToken(user);
    res.cookie('token', token, COOKIE_OPTIONS);
    res.json({ success: true, message: 'Centre de rattachement mis à jour.', user });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors de la mise à jour du centre.' });
  }
};
