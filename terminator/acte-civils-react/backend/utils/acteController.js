const { pool } = require('../config/db');
const { LOCALISATION_FIELDS, OFFICIER_FIELDS, localisationValues, officierValues } = require('./officierInfo');
const { logActivite } = require('./journal');
const workflow = require('./workflow');

function today() {
  return new Date().toISOString().slice(0, 10);
}

// Construit les 6 handlers standards (list, getOne, create, update, remove)
// + (approve, reject) partagés par les 4 types d'actes, à partir d'une
// configuration propre à chaque type (colonnes, préfixe du numéro officiel,
// champs facultatifs, colonnes supplémentaires comme la photo des mariés).
//
//   table              : nom de la table SQL ('naissance', 'mariage', ...)
//   typeActe           : clé utilisée dans journal_activite / notification
//   prefix             : préfixe de l'identifiant officiel (ex: 'CMR-237-')
//   fields             : colonnes saisies dans le formulaire (dans l'ordre)
//   optionalFields     : sous-ensemble de `fields` non obligatoires
//   listSelect         : colonnes renvoyées par la liste (SELECT ...)
//   extraCreate(req)   : { columns:[], values:[] } — colonnes supplémentaires
//                        à la création (ex: photo_maries)
//   extraUpdate(req)   : { columns:[], values:[] } — idem à la mise à jour
function createActeController({
  table,
  typeActe,
  prefix,
  fields,
  optionalFields = [],
  listSelect,
  extraCreate = () => ({ columns: [], values: [] }),
  extraUpdate = () => ({ columns: [], values: [] }),
}) {
  const UPDATE_FIELDS = fields.filter((f) => f !== 'date_enregistrement');

  return {
    // GET /api/<actes> — restreint automatiquement au sous-centre de
    // l'utilisateur connecté (officier/secrétaire), ou à tous les
    // sous-centres pour un administrateur (voir utils/workflow.js).
    async list(req, res) {
      try {
        const { where, params } = workflow.listFilter(req);
        const [rows] = await pool.query(
          `SELECT ${listSelect} FROM ${table} ${where} ORDER BY id_auto DESC`,
          params
        );
        res.json({ success: true, data: rows });
      } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Erreur lors de la récupération des actes.' });
      }
    },

    async getOne(req, res) {
      try {
        const [rows] = await pool.query(`SELECT * FROM ${table} WHERE id_auto = ? OR id = ?`, [req.params.id, req.params.id]);
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'Acte introuvable.' });
        const acte = rows[0];
        if (req.user.role !== 'administrateur' && acte.sous_centre_id !== req.user.sous_centre_id) {
          return res.status(403).json({ success: false, message: "Cet acte n'appartient pas à votre sous-centre." });
        }
        res.json({ success: true, data: acte });
      } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Erreur serveur.' });
      }
    },

    // POST /api/<actes> — la localisation, l'auteur de l'enregistrement et
    // le statut de validation sont 100% automatiques (voir utils/officierInfo.js
    // et utils/workflow.js) : jamais saisis à la main dans le formulaire.
    async create(req, res) {
      try {
        const body = { ...req.body, date_enregistrement: today() };
        for (const f of fields) {
          if (optionalFields.includes(f)) continue;
          if (!body[f]) return res.status(400).json({ success: false, message: `Le champ "${f}" est obligatoire.` });
        }

        const extras = workflow.computeCreateExtras(req);
        const extra = extraCreate(req);

        const values = fields.map((f) => body[f] ?? null);
        const allColumns = [...fields, ...LOCALISATION_FIELDS, ...OFFICIER_FIELDS, ...Object.keys(extras), ...extra.columns];
        const allValues = [...values, ...localisationValues(req), ...officierValues(req), ...Object.values(extras), ...extra.values];

        const [result] = await pool.query(
          `INSERT INTO ${table} (${allColumns.join(', ')}) VALUES (${allColumns.map(() => '?').join(', ')})`,
          allValues
        );

        const numero = `${prefix}${String(result.insertId).padStart(5, '0')}`;
        await pool.query(`UPDATE ${table} SET id = ? WHERE id_auto = ?`, [numero, result.insertId]);

        await logActivite(req, 'creation', {
          type_acte: typeActe,
          acte_id: numero,
          sous_centre_id: extras.sous_centre_id,
          details: `Enregistrement d'un acte ${typeActe} (${numero}).`,
        });
        await workflow.notifyOnCreate(req, typeActe, extras, numero);

        const [officier_etat_civil, secretaire_etat_civil] = officierValues(req);
        res.status(201).json({
          success: true,
          message: extras.statut === 'en_attente'
            ? 'Acte envoyé avec succès et en attente de validation.'
            : 'Déclaration enregistrée avec succès.',
          id: numero,
          id_auto: result.insertId,
          statut: extras.statut,
          officier_etat_civil,
          secretaire_etat_civil,
        });
      } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: "Erreur serveur lors de l'enregistrement." });
      }
    },

    // PUT /api/<actes>/:id — une secrétaire ne peut modifier que ses propres
    // actes tant qu'ils sont "en_attente" ; un officier peut modifier tout
    // acte de son sous-centre ; l'administrateur peut tout modifier.
    async update(req, res) {
      try {
        const [rows] = await pool.query(`SELECT * FROM ${table} WHERE id_auto = ? OR id = ?`, [req.params.id, req.params.id]);
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'Acte introuvable.' });
        const acte = rows[0];

        if (!workflow.canModify(req, acte)) {
          return res.status(403).json({
            success: false,
            message: "Vous n'êtes pas autorisé à modifier cet acte (il a peut-être déjà été validé ou rejeté).",
          });
        }

        const body = req.body;
        const values = UPDATE_FIELDS.map((f) => body[f] ?? null);
        let sql = `UPDATE ${table} SET ${UPDATE_FIELDS.map((f) => `${f} = ?`).join(', ')}`;
        const params = [...values];

        const extra = extraUpdate(req);
        extra.columns.forEach((c, i) => {
          sql += `, ${c} = ?`;
          params.push(extra.values[i]);
        });

        sql += ' WHERE id_auto = ?';
        params.push(acte.id_auto);
        await pool.query(sql, params);

        await logActivite(req, 'modification', {
          type_acte: typeActe,
          acte_id: acte.id,
          sous_centre_id: acte.sous_centre_id,
          details: `Modification de l'acte ${typeActe} n°${acte.id}.`,
        });

        res.json({ success: true, message: 'Acte mis à jour.' });
      } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Erreur lors de la mise à jour.' });
      }
    },

    // DELETE /api/<actes>/:id — administrateur, ou officier de son sous-centre.
    async remove(req, res) {
      try {
        const [rows] = await pool.query(`SELECT * FROM ${table} WHERE id_auto = ? OR id = ?`, [req.params.id, req.params.id]);
        if (rows.length === 0) return res.status(404).json({ success: false, message: 'Acte introuvable.' });
        const acte = rows[0];

        if (!workflow.canDelete(req, acte)) {
          return res.status(403).json({ success: false, message: "Vous n'êtes pas autorisé à supprimer cet acte." });
        }

        await pool.query(`DELETE FROM ${table} WHERE id_auto = ?`, [acte.id_auto]);

        await logActivite(req, 'suppression', {
          type_acte: typeActe,
          acte_id: acte.id,
          sous_centre_id: acte.sous_centre_id,
          details: `Suppression de l'acte ${typeActe} n°${acte.id}.`,
        });

        res.json({ success: true, message: 'Acte supprimé.' });
      } catch (err) {
        console.error(err);
        res.status(500).json({ success: false, message: 'Erreur lors de la suppression.' });
      }
    },

    // PUT /api/<actes>/:id/approve — validation par un officier de son sous-centre
    approve: workflow.makeApprove(table, typeActe),
    // PUT /api/<actes>/:id/reject — rejet motivé par un officier de son sous-centre
    reject: workflow.makeReject(table, typeActe),
  };
}

module.exports = { createActeController };
