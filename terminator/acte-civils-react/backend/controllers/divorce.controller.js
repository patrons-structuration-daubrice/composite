const { createActeController } = require('../utils/acteController');

const FIELDS = [
  'numero_jugement', 'tribunal', 'date_jugement', 'date_mariage_initial',
  'prenom_epoux', 'nom_epoux', 'profession_epoux',
  'prenom_epouse', 'nom_epouse', 'profession_epouse',
  'motif', 'garde_enfants',
  'date_enregistrement', 'type_declaration',
];

const OPTIONAL_FIELDS = ['motif', 'garde_enfants'];

module.exports = createActeController({
  table: 'divorce',
  typeActe: 'divorce',
  prefix: 'CMR-DIV-',
  fields: FIELDS,
  optionalFields: OPTIONAL_FIELDS,
  listSelect: 'id_auto, id, nom_epoux, prenom_epoux, nom_epouse, prenom_epouse, date_jugement, statut, sous_centre_id',
});
