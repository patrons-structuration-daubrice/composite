const { pool } = require('../config/db');
const { listFilter } = require('../utils/workflow');

// GET /api/dashboard/stats — équivalent des compteurs de ACCUEIL_mairie.php / ADMIN/index.php
// Un administrateur voit les totaux globaux ; un officier/une secrétaire ne
// voit que les chiffres de son propre sous-centre.
exports.stats = async (req, res) => {
  try {
    const { where, params } = listFilter(req);

    const count = async (table) => {
      const [[row]] = await pool.query(`SELECT COUNT(*) AS total FROM ${table} ${where}`, params);
      return row.total;
    };
    const countPending = async (table) => {
      const pendingWhere = where ? `${where} AND statut = 'en_attente'` : `WHERE statut = 'en_attente'`;
      const [[row]] = await pool.query(`SELECT COUNT(*) AS total FROM ${table} ${pendingWhere}`, params);
      return row.total;
    };

    const naissances = await count('naissance');
    const mariages = await count('mariage');
    const deces = await count('deces');
    const divorces = await count('divorce');

    const enAttente =
      (await countPending('naissance')) +
      (await countPending('mariage')) +
      (await countPending('deces')) +
      (await countPending('divorce'));

    let officiers = 0;
    if (req.user.role === 'administrateur') {
      const [[row]] = await pool.query(
        `SELECT COUNT(*) AS total FROM officier o JOIN sous_centre sc ON sc.id = o.sous_centre_id WHERE sc.admin_id = ?`,
        [req.user.id]
      );
      officiers = row.total;
    }

    const [dernieresNaissances] = await pool.query(
      `SELECT id, nom_enfant, prenom_enfant, date_naissance, statut FROM naissance ${where} ORDER BY id_auto DESC LIMIT 5`,
      params
    );
    const [derniersMariages] = await pool.query(
      `SELECT id, nom_epoux, nom_epouse, date_mariage, statut FROM mariage ${where} ORDER BY id_auto DESC LIMIT 5`,
      params
    );

    res.json({
      success: true,
      data: {
        totals: { naissances, mariages, deces, divorces, officiers, enAttente },
        dernieresNaissances,
        derniersMariages,
      },
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: 'Erreur lors du calcul des statistiques.' });
  }
};
