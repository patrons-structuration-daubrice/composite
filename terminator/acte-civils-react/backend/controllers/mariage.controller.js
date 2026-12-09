const { createActeController } = require('../utils/acteController');

const FIELDS = [
  'numero_mariage', 'lieu_mariage', 'type_mariage', 'date_mariage', 'regime_matrimonial', 'systeme_matrimonial', 'montant_dot',
  'prenom_epoux', 'nom_epoux', 'profession_epoux', 'date_naissance_epoux', 'lieu_naissance_epoux',
  'prenom_pere_epoux', 'prenom_mere_epoux', 'residence_epoux', 'nationalite_epoux', 'document_reference_epoux', 'chef_famille_epoux', 'temoin_epoux',
  'prenom_epouse', 'nom_epouse', 'profession_epouse', 'date_naissance_epouse', 'lieu_naissance_epouse',
  'prenom_pere_epouse', 'prenom_mere_epouse', 'residence_epouse', 'nationalite_epouse', 'document_reference_epouse', 'chef_famille_epouse', 'temoin_epouse',
  'date_enregistrement', 'type_declaration',
  'centre_etat_civil', 'centre_rattachement', 'lieu_signature', 'date_signature', 'date_mariage_lettres',
];

const OPTIONAL_FIELDS = [
  'numero_mariage', 'montant_dot', 'systeme_matrimonial',
  'nationalite_epoux', 'document_reference_epoux', 'chef_famille_epoux', 'temoin_epoux',
  'nationalite_epouse', 'document_reference_epouse', 'chef_famille_epouse', 'temoin_epouse',
  'centre_etat_civil', 'centre_rattachement',
  'lieu_signature', 'date_signature', 'date_mariage_lettres',
];

module.exports = createActeController({
  table: 'mariage',
  typeActe: 'mariage',
  prefix: 'CMR-MAR-',
  fields: FIELDS,
  optionalFields: OPTIONAL_FIELDS,
  listSelect: 'id_auto, id, nom_epoux, prenom_epoux, nom_epouse, prenom_epouse, date_mariage, statut, sous_centre_id',
  extraCreate: (req) => ({
    columns: ['photo_maries'],
    values: [req.file ? `/uploads/${req.file.filename}` : null],
  }),
  extraUpdate: (req) => (req.file ? { columns: ['photo_maries'], values: [`/uploads/${req.file.filename}`] } : { columns: [], values: [] }),
});
