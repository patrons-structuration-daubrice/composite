const fs = require('fs');
const path = require('path');
const { pool } = require('../config/db');
const { logActivite } = require('../utils/journal');

const SOUCHE_DIR = path.join(__dirname, '..', 'souche');

const TABLE_BY_TYPE = {
  naissance: 'naissance',
  mariage: 'mariage',
  deces: 'deces',
  divorce: 'divorce',
};

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

// MySQL renvoie les TIMESTAMP en "YYYY-MM-DD HH:MM:SS" (dateStrings: true
// dans config/db.js) ; on les rend parsables de façon fiable par `Date`.
function parseSqlDate(value) {
  if (!value) return null;
  return new Date(String(value).replace(' ', 'T'));
}

/**
 * Détermine si un acte peut être imprimé/archivé dans la souche :
 *  - 'new'     : jamais imprimé -> impression normale.
 *  - 'replace' : déjà imprimé, mais modifié depuis (updated_at postérieur à
 *                la dernière impression) -> l'ancienne souche doit être
 *                remplacée par la nouvelle.
 *  - 'blocked' : déjà imprimé et non modifié depuis -> impression refusée.
 *  - 'not_found' : l'acte n'existe pas.
 */
async function evaluatePrint(typeActe, acteId) {
  const table = TABLE_BY_TYPE[typeActe];
  if (!table) throw new Error(`Type d'acte inconnu : ${typeActe}`);

  const [acteRows] = await pool.query(
    `SELECT COALESCE(updated_at, created_at) AS derniere_maj FROM ${table} WHERE id_auto = ? OR id = ?`,
    [acteId, acteId]
  );
  if (acteRows.length === 0) {
    return { status: 'not_found' };
  }
  const derniereMaj = parseSqlDate(acteRows[0].derniere_maj);

  const [soucheRows] = await pool.query(
    `SELECT id, chemin_fichier, created_at FROM souche
     WHERE type_acte = ? AND acte_id = ? ORDER BY created_at DESC`,
    [typeActe, String(acteId)]
  );

  if (soucheRows.length === 0) {
    return { status: 'new' };
  }

  const dernierePression = soucheRows[0];
  const dateImpression = parseSqlDate(dernierePression.created_at);

  if (derniereMaj && dateImpression && derniereMaj > dateImpression) {
    return { status: 'replace', soucheRows };
  }

  return { status: 'blocked', lastPrint: dernierePression };
}

// Supprime du disque + de la table `souche` toutes les impressions
// précédentes d'un acte (utilisé quand on remplace suite à une modification).
async function clearPreviousSouche(soucheRows) {
  for (const row of soucheRows) {
    const filepath = path.join(__dirname, '..', row.chemin_fichier.replace(/^[/\\]/, ''));
    fs.unlink(filepath, (err) => {
      if (err && err.code !== 'ENOENT') console.error('❌ Erreur suppression ancien PDF souche :', err);
    });
  }
  const ids = soucheRows.map((r) => r.id);
  if (ids.length > 0) {
    await pool.query(`DELETE FROM souche WHERE id IN (${ids.map(() => '?').join(', ')})`, ids);
  }
}

/**
 * Middleware à placer AVANT `archiveSouche` sur les routes d'impression.
 * Bloque la réimpression d'un acte déjà imprimé et non modifié depuis ;
 * si l'acte a été modifié, supprime l'ancienne souche pour la remplacer.
 *
 * @param {string} typeActe - 'naissance' | 'mariage' | 'deces' | 'divorce'
 */
function preventDuplicatePrint(typeActe) {
  return async (req, res, next) => {
    try {
      const acteId = req.params.id;
      const evaluation = await evaluatePrint(typeActe, acteId);

      if (evaluation.status === 'not_found') {
        return res.status(404).json({ success: false, message: 'Acte introuvable.' });
      }

      if (evaluation.status === 'blocked') {
        return res.status(409).json({
          success: false,
          code: 'DEJA_IMPRIME',
          message: "Cet acte a déjà été imprimé et archivé dans la souche. Modifiez l'acte avant de pouvoir l'imprimer à nouveau.",
          derniere_impression: evaluation.lastPrint,
        });
      }

      if (evaluation.status === 'replace') {
        await clearPreviousSouche(evaluation.soucheRows);
      }

      // 'new' ou 'replace' (souche nettoyée) -> on laisse archiveSouche() écrire la nouvelle impression
      next();
    } catch (err) {
      console.error('❌ Erreur vérification doublon souche :', err);
      res.status(500).json({ success: false, message: 'Erreur serveur lors de la vérification de la souche.' });
    }
  };
}

/**
 * Middleware à placer AVANT un contrôleur qui génère un PDF (pdfkit `doc.pipe(res)`).
 * Il intercepte tout ce qui est écrit dans la réponse HTTP, l'enregistre tel quel
 * dans backend/souche/<typeActe>/<numero>.pdf, puis journalise l'opération dans la
 * table `souche` — sans rien changer au comportement normal (le PDF continue d'être
 * envoyé au navigateur exactement comme avant).
 *
 * @param {string} typeActe - 'naissance' | 'mariage' | 'deces' | 'divorce'
 */
function archiveSouche(typeActe) {
  return (req, res, next) => {
    const chunks = [];
    const originalWrite = res.write.bind(res);
    const originalEnd = res.end.bind(res);

    res.write = (chunk, ...args) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      return originalWrite(chunk, ...args);
    };

    res.end = (chunk, ...args) => {
      if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      const result = originalEnd(chunk, ...args);

      if (res.statusCode === 200 && chunks.length > 0) {
        const buffer = Buffer.concat(chunks);
        const acteId = req.params.id;
        const dir = path.join(SOUCHE_DIR, typeActe);

        try {
          ensureDir(dir);
          const numero = String(acteId).replace(/[^a-zA-Z0-9._-]/g, '_');
          const filename = `${typeActe}-${numero}-${Date.now()}.pdf`;
          const filepath = path.join(dir, filename);

          fs.writeFile(filepath, buffer, (err) => {
            if (err) {
              console.error('❌ Erreur écriture souche :', err);
              return;
            }
            pool
              .query(
                `INSERT INTO souche (type_acte, acte_id, chemin_fichier, imprime_par, created_at)
                 VALUES (?, ?, ?, ?, NOW())`,
                [typeActe, acteId, `/souche/${typeActe}/${filename}`, req.user?.email || req.user?.nom || 'inconnu']
              )
              .then(() => logActivite(req, 'impression', { type_acte: typeActe, acte_id: acteId, details: `Impression de l'acte ${typeActe} n°${acteId}.` }))
              .catch((e) => console.error('❌ Erreur insertion souche :', e));
          });
        } catch (e) {
          console.error('❌ Erreur archivage souche :', e);
        }
      }

      return result;
    };

    next();
  };
}

module.exports = { archiveSouche, preventDuplicatePrint, evaluatePrint, SOUCHE_DIR };
