// Crée un compte Administrateur par défaut pour pouvoir se connecter immédiatement.
// Usage : npm run seed  (depuis le dossier backend, avec le .env configuré)
//
// NOTE : cette même logique tourne désormais AUSSI automatiquement au démarrage
// du serveur (voir server.js) — ce script reste disponible pour un lancement manuel.
require('dotenv').config();
const { ensureDefaultAdmin } = require('./ensureAdmin');

ensureDefaultAdmin()
  .then((result) => {
    if (!result.created) {
      console.log('ℹ️  Un compte administrateur existe déjà, aucune action nécessaire.');
    }
    process.exit(0);
  })
  .catch((err) => {
    console.error('❌ Erreur lors du seed :', err);
    process.exit(1);
  });
