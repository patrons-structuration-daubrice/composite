const { createActeController } = require('../utils/acteController');

// officier_etat_civil, secretaire_etat_civil, la localisation et le statut
// de validation ne sont plus saisis dans le formulaire : ils sont dérivés
// automatiquement du compte connecté et du workflow (voir utils/officierInfo.js
// et utils/workflow.js).
const FIELDS = [
  'prenom_enfant', 'nom_enfant', 'date_naissance', 'heure_naissance', 'lieu_naissance',
  'sexe_enfant', 'cabinet_naissance',
  'prenom_pere', 'nom_pere', 'cni_pere', 'profession_pere', 'date_naissance_pere',
  'lieu_naissance_pere', 'domicile_pere', 'nationalite_pere',
  'prenom_mere', 'nom_mere', 'cni_mere', 'profession_mere', 'date_naissance_mere',
  'lieu_naissance_mere', 'domicile_mere', 'nationalite_mere',
  'prenom_temoin1', 'nom_temoin1', 'profession_temoin1', 'adresse_temoin1',
  'prenom_temoin2', 'nom_temoin2', 'profession_temoin2', 'adresse_temoin2',
  'date_enregistrement', 'type_declaration',
];

const OPTIONAL_FIELDS = ['nom_temoin2', 'prenom_temoin2', 'profession_temoin2', 'adresse_temoin2'];

module.exports = createActeController({
  table: 'naissance',
  typeActe: 'naissance',
  prefix: 'CMR-237-',
  fields: FIELDS,
  optionalFields: OPTIONAL_FIELDS,
  listSelect: 'id_auto, id, nom_enfant, prenom_enfant, sexe_enfant, date_naissance, statut, sous_centre_id',
});
