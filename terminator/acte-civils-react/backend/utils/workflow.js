const { pool } = require('../config/db');
const { fullName } = require('./officierInfo');
const { logActivite } = require('./journal');
const { notifyOfficiersDuSousCentre, notifySecretaire } = require('./notify');

// Colonnes de workflow communes aux 4 tables d'actes (voir migration_v3_multirole.sql)
const WORKFLOW_FIELDS = [
  'sous_centre_id', 'statut', 'enregistre_par_type', 'enregistre_par_nom',
  'id_officier', 'id_secretaire', 'valide_par_id', 'valide_par_nom', 'date_validation',
];

const LABELS = {
  naissance: 'de naissance',
  mariage: 'de mariage',
  deces: 'de décès',
  divorce: 'de divorce',
};

// Calcule les valeurs de workflow à insérer à la CRÉATION d'un acte, à
// partir du compte connecté :
//  - secrétaire -> statut "en_attente" (en attente de validation par un officier)
//  - officier / administrateur -> auto-validé (statut "validee")
function computeCreateExtras(req) {
  const role = req.user?.role;
  const now = new Date();
  const nom = fullName(req.user?.prenom, req.user?.nom);

  if (role === 'secretaire') {
    return {
      sous_centre_id: req.user.sous_centre_id || null,
      statut: 'en_attente',
      enregistre_par_type: 'secretaire',
      enregistre_par_nom: nom,
      id_officier: null,
      id_secretaire: req.user.id,
      valide_par_id: null,
      valide_par_nom: null,
      date_validation: null,
    };
  }

  if (role === 'officier') {
    return {
      sous_centre_id: req.user.sous_centre_id || null,
      statut: 'validee',
      enregistre_par_type: 'officier',
      enregistre_par_nom: nom,
      id_officier: req.user.id,
      id_secretaire: null,
      valide_par_id: req.user.id,
      valide_par_nom: nom,
      date_validation: now,
    };
  }

  // administrateur
  return {
    sous_centre_id: null,
    statut: 'validee',
    enregistre_par_type: 'administrateur',
    enregistre_par_nom: nom,
    id_officier: null,
    id_secretaire: null,
    valide_par_id: null,
    valide_par_nom: nom,
    date_validation: now,
  };
}

// Construit la clause WHERE (+ paramètres) qui restreint la liste des actes
// visibles selon le rôle connecté :
//  - administrateur : tout voit (éventuellement filtré par ?sous_centre_id=)
//  - officier / secrétaire : uniquement les actes de son propre sous-centre
function listFilter(req) {
  const role = req.user?.role;
  if (role === 'administrateur') {
    if (req.query.sous_centre_id) {
      return { where: 'WHERE sous_centre_id = ?', params: [req.query.sous_centre_id] };
    }
    return { where: '', params: [] };
  }
  return { where: 'WHERE sous_centre_id = ?', params: [req.user?.sous_centre_id || 0] };
}

// Un acte n'est modifiable que par :
//  - l'administrateur (toujours),
//  - un officier de son propre sous-centre,
//  - la secrétaire qui l'a enregistré, tant qu'il est encore "en_attente"
//    (une fois validé/rejeté, seul un officier peut le corriger).
function canModify(req, acte) {
  const role = req.user?.role;
  if (role === 'administrateur') return true;
  if (role === 'officier') return acte.sous_centre_id === req.user.sous_centre_id;
  if (role === 'secretaire') {
    return acte.sous_centre_id === req.user.sous_centre_id && acte.statut === 'en_attente';
  }
  return false;
}

// Seuls l'administrateur et un officier de son sous-centre peuvent supprimer.
function canDelete(req, acte) {
  const role = req.user?.role;
  if (role === 'administrateur') return true;
  if (role === 'officier') return acte.sous_centre_id === req.user.sous_centre_id;
  return false;
}

// Seuls les actes validés peuvent être imprimés (extrait / copie littérale),
// que ce soit par la secrétaire ou par l'officier. L'administrateur n'est
// pas soumis à cette restriction (supervision globale).
function canPrint(req, acte) {
  if (req.user?.role === 'administrateur') return true;
  return acte.statut === 'validee';
}

// Middleware générique : bloque l'impression d'un acte non encore validé.
function requireValidatedForPrint(table) {
  return async (req, res, next) => {
    try {
      const [rows] = await pool.query(`SELECT statut, sous_centre_id FROM ${table} WHERE id_auto = ? OR id = ?`, [req.params.id, req.params.id]);
      if (rows.length === 0) return res.status(404).json({ success: false, message: 'Acte introuvable.' });
      const acte = rows[0];
      if (req.user.role !== 'administrateur' && acte.sous_centre_id !== req.user.sous_centre_id) {
        return res.status(403).json({ success: false, message: "Cet acte n'appartient pas à votre sous-centre." });
      }
      if (!canPrint(req, acte)) {
        return res.status(403).json({
          success: false,
          code: 'NON_VALIDE',
          message: "Cet acte doit d'abord être approuvé par un officier avant de pouvoir être imprimé.",
        });
      }
      next();
    } catch (err) {
      console.error(err);
      res.status(500).json({ success: false, message: "Erreur lors de la vérification du statut de l'acte." });
    }
  };
}

// POST /:id/approve — un officier approuve un acte "en_attente" de son
// propre sous-centre. Son nom s'enregistre alors automatiquement comme
// officier_etat_civil (utilisé sur le PDF final), et la secrétaire qui a
// enregistré l'acte est notifiée.
function makeApprove(table, typeActe) {
  return async (req, res) => {
    try {
      if (req.user.role !== 'officier') {
        return res.status(403).json({ success: false, message: "Seul un officier d'état civil peut approuver un acte." });
      }
      const [rows] = await pool.query(`SELECT * FROM ${table} WHERE id_auto = ? OR id = ?`, [req.params.id, req.params.id]);
      if (rows.length === 0) return res.status(404).json({ success: false, message: 'Acte introuvable.' });
      const acte = rows[0];

      if (acte.sous_centre_id !== req.user.sous_centre_id) {
        return res.status(403).json({ success: false, message: "Cet acte n'appartient pas à votre sous-centre." });
      }
      if (acte.statut === 'validee') {
        return res.status(409).json({ success: false, message: 'Cet acte a déjà été approuvé.' });
      }

      const nomOfficier = fullName(req.user.prenom, req.user.nom);
      await pool.query(
        `UPDATE ${table} SET statut = 'validee', valide_par_id = ?, valide_par_nom = ?, date_validation = NOW(),
                motif_rejet = NULL, officier_etat_civil = ?
         WHERE id_auto = ?`,
        [req.user.id, nomOfficier, nomOfficier, acte.id_auto]
      );

      await logActivite(req, 'validation', { type_acte: typeActe, acte_id: acte.id, sous_centre_id: acte.sous_centre_id, details: `Acte ${LABELS[typeActe]} n°${acte.id} approuvé.` });

      if (acte.id_secretaire) {
        await notifySecretaire(acte.id_secretaire, {
          sous_centre_id: acte.sous_centre_id,
          titre: 'Acte approuvé',
          message: `L'acte ${LABELS[typeActe]} n°${acte.id} a été approuvé par ${nomOfficier} et peut désormais être imprimé.`,
          type_acte: typeActe,
          acte_id: acte.id,
        });
      }

      res.json({ success: true, message: 'Acte approuvé avec succès.' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ success: false, message: "Erreur lors de l'approbation de l'acte." });
    }
  };
}

// POST /:id/reject — un officier rejette un acte "en_attente" de son
// propre sous-centre, avec un motif obligatoire. La secrétaire est notifiée
// pour pouvoir corriger et renvoyer l'acte.
function makeReject(table, typeActe) {
  return async (req, res) => {
    try {
      if (req.user.role !== 'officier') {
        return res.status(403).json({ success: false, message: "Seul un officier d'état civil peut rejeter un acte." });
      }
      const { motif } = req.body;
      if (!motif || !motif.trim()) {
        return res.status(400).json({ success: false, message: 'Le motif du rejet est obligatoire.' });
      }
      const [rows] = await pool.query(`SELECT * FROM ${table} WHERE id_auto = ? OR id = ?`, [req.params.id, req.params.id]);
      if (rows.length === 0) return res.status(404).json({ success: false, message: 'Acte introuvable.' });
      const acte = rows[0];

      if (acte.sous_centre_id !== req.user.sous_centre_id) {
        return res.status(403).json({ success: false, message: "Cet acte n'appartient pas à votre sous-centre." });
      }

      const nomOfficier = fullName(req.user.prenom, req.user.nom);
      await pool.query(
        `UPDATE ${table} SET statut = 'rejetee', valide_par_id = ?, valide_par_nom = ?, date_validation = NOW(), motif_rejet = ?
         WHERE id_auto = ?`,
        [req.user.id, nomOfficier, motif.trim(), acte.id_auto]
      );

      await logActivite(req, 'rejet', { type_acte: typeActe, acte_id: acte.id, sous_centre_id: acte.sous_centre_id, details: `Acte ${LABELS[typeActe]} n°${acte.id} rejeté : ${motif.trim()}` });

      if (acte.id_secretaire) {
        await notifySecretaire(acte.id_secretaire, {
          sous_centre_id: acte.sous_centre_id,
          titre: 'Acte rejeté',
          message: `L'acte ${LABELS[typeActe]} n°${acte.id} a été rejeté par ${nomOfficier} : ${motif.trim()}`,
          type_acte: typeActe,
          acte_id: acte.id,
        });
      }

      res.json({ success: true, message: 'Acte rejeté.' });
    } catch (err) {
      console.error(err);
      res.status(500).json({ success: false, message: 'Erreur lors du rejet de l\'acte.' });
    }
  };
}

// Notifie les officiers du sous-centre après la création d'un acte par une secrétaire.
async function notifyOnCreate(req, typeActe, extras, numero) {
  if (extras.enregistre_par_type !== 'secretaire') return;
  await notifyOfficiersDuSousCentre(extras.sous_centre_id, {
    titre: 'Nouvel acte en attente',
    message: `${extras.enregistre_par_nom} a enregistré un acte ${LABELS[typeActe]} (n°${numero}) en attente de validation.`,
    type_acte: typeActe,
    acte_id: numero,
  });
}

module.exports = {
  WORKFLOW_FIELDS,
  computeCreateExtras,
  listFilter,
  canModify,
  canDelete,
  canPrint,
  requireValidatedForPrint,
  makeApprove,
  makeReject,
  notifyOnCreate,
};
