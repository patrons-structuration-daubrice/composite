// Construit automatiquement les informations qui ne doivent plus jamais
// être saisies librement dans les formulaires d'actes, à partir du compte
// actuellement connecté (req.user) :
//
// - localisation (centre, departement, arrondissement, region) : reprise
//   du sous-centre affecté à l'officier/la secrétaire connecté(e), ou du
//   centre de l'administrateur s'il déclare lui-même.
// - officier_etat_civil / secretaire_etat_civil : champs "texte" historiques
//   utilisés par les PDF (voir controllers/pdf.*), renseignés désormais par
//   le workflow de validation (utils/workflow.js) plutôt qu'à la création.

const LOCALISATION_FIELDS = ['centre', 'departement', 'arrondissement', 'region'];
const OFFICIER_FIELDS = ['officier_etat_civil', 'secretaire_etat_civil'];

function fullName(prenom, nom) {
  const value = `${prenom || ''} ${nom || ''}`.trim();
  return value || null;
}

// Nom complet de la personne actuellement connectée (quel que soit son rôle)
function currentUserFullName(req) {
  if (!req.user) return null;
  return fullName(req.user.prenom, req.user.nom);
}

// Valeurs à insérer dans l'ordre : [officier_etat_civil, secretaire_etat_civil]
// - Un officier ou un administrateur qui déclare lui-même un acte : son nom
//   apparaît immédiatement comme officier_etat_civil (l'acte est auto-validé).
// - Une secrétaire qui déclare un acte : seul secretaire_etat_civil est
//   renseigné ; officier_etat_civil restera vide jusqu'à la validation par
//   un officier (voir utils/workflow.js -> approve()).
function officierValues(req) {
  if (!req.user) return [null, null];
  if (req.user.role === 'secretaire') {
    return [null, currentUserFullName(req)];
  }
  // officier ou administrateur
  return [currentUserFullName(req), null];
}

// Idem pour la localisation (centre, departement, arrondissement, region) :
// reprise telle qu'enregistrée sur le compte connecté (synchronisée depuis
// le sous-centre lors de la connexion, voir auth.controller.js).
function localisationValues(req) {
  return LOCALISATION_FIELDS.map((f) => req.user?.[f] || null);
}

module.exports = {
  LOCALISATION_FIELDS,
  OFFICIER_FIELDS,
  fullName,
  currentUserFullName,
  officierValues,
  localisationValues,
};
