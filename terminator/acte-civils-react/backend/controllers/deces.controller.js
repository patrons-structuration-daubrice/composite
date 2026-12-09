const { createActeController } = require('../utils/acteController');

const FIELDS = [
  'prenom_defunt', 'nom_defunt', 'date_naissance_defunt', 'lieu_naissance_defunt', 'date_deces', 'lieu_deces', 'sexe_defunt',
  'situation_matrimoniale', 'profession_defunt', 'domicile_defunt', 'nom_pere_defunt', 'nom_mere_defunt',
  'prenom_proche', 'nom_proche', 'relation', 'adresse_proche', 'telephone_proche', 'profession_proche',
  'prenom_temoin1', 'nom_temoin1', 'profession_temoin1', 'adresse_temoin1',
  'prenom_temoin2', 'nom_temoin2', 'profession_temoin2', 'adresse_temoin2',
  'date_enregistrement', 'type_declaration',
];

const OPTIONAL_FIELDS = [
  'lieu_naissance_defunt', 'situation_matrimoniale', 'profession_defunt', 'domicile_defunt',
  'nom_pere_defunt', 'nom_mere_defunt', 'prenom_temoin2', 'nom_temoin2', 'profession_temoin2', 'adresse_temoin2',
];

module.exports = createActeController({
  table: 'deces',
  typeActe: 'deces',
  prefix: 'CMR-DCS-',
  fields: FIELDS,
  optionalFields: OPTIONAL_FIELDS,
  listSelect: 'id_auto, id, nom_defunt, prenom_defunt, sexe_defunt, date_deces, statut, sous_centre_id',
});
