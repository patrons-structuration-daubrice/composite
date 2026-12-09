const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');

const DEFAULT_ADMIN = {
  prenom: 'Super',
  nom: 'Admin',
  telephone: '+237600000000',
  email: 'admin@mairie.cm',
  password: 'Admin@123',
  centre: 'Centre Principal',
  departement: 'À renseigner',
  arrondissement: 'À renseigner',
  region: 'À renseigner',
};

/**
 * Crée un compte administrateur par défaut UNIQUEMENT si la table `admin`
 * est totalement vide (aucune vérification par email : on regarde le nombre
 * total de lignes, pour ne jamais recréer de doublon après la 1ère fois).
 *
 * Appelée automatiquement au démarrage du serveur (voir server.js) et
 * réutilisable manuellement via `npm run seed`.
 */
async function ensureDefaultAdmin() {
  const [[{ total }]] = await pool.query('SELECT COUNT(*) AS total FROM admin');

  if (total > 0) {
    return { created: false };
  }

  const hashed = await bcrypt.hash(DEFAULT_ADMIN.password, 10);
  await pool.query(
    'INSERT INTO admin (prenom, nom, telephone, email, mot_de_passe, centre, departement, arrondissement, region) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [
      DEFAULT_ADMIN.prenom, DEFAULT_ADMIN.nom, DEFAULT_ADMIN.telephone, DEFAULT_ADMIN.email, hashed,
      DEFAULT_ADMIN.centre, DEFAULT_ADMIN.departement, DEFAULT_ADMIN.arrondissement, DEFAULT_ADMIN.region,
    ]
  );

  console.log('✅ Aucun administrateur trouvé : un compte par défaut a été créé automatiquement.');
  console.log('   Email         :', DEFAULT_ADMIN.email);
  console.log('   Mot de passe  :', DEFAULT_ADMIN.password);
  console.log('   ⚠️  Changez ce mot de passe et le centre de rattachement (Mon profil) dès la première connexion.');

  return { created: true, email: DEFAULT_ADMIN.email, password: DEFAULT_ADMIN.password };
}

module.exports = { ensureDefaultAdmin, DEFAULT_ADMIN };
