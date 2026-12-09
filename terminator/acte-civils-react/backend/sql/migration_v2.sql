-- ============================================================
-- Migration v2 — à exécuter UNE FOIS sur ta base existante `daubrice`
-- (via phpMyAdmin > onglet SQL, ou en ligne de commande mysql)
--
-- Ce script est écrit avec IF NOT EXISTS partout : tu peux le relancer
-- sans risque, il ne dupliquera rien.
-- ============================================================

USE daubrice;

-- Table d'archivage des actes imprimés (souche)
CREATE TABLE IF NOT EXISTS souche (
    id INT AUTO_INCREMENT PRIMARY KEY,
    type_acte ENUM('naissance', 'mariage', 'deces', 'divorce') NOT NULL,
    acte_id VARCHAR(30) NOT NULL,
    chemin_fichier VARCHAR(255) NOT NULL,
    imprime_par VARCHAR(150),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- NOTE : les colonnes supplémentaires de `deces` (lieu_naissance_defunt,
-- situation_matrimoniale, profession_defunt, domicile_defunt, nom_pere_defunt,
-- nom_mere_defunt) et de `mariage` (systeme_matrimonial, nationalite_epoux/epouse,
-- document_reference_epoux/epouse, chef_famille_epoux/epouse, temoin_epoux/epouse,
-- secretaire_etat_civil, centre_etat_civil, centre_rattachement, lieu_signature,
-- date_signature, date_mariage_lettres) existent déjà dans ton dump `daubrice.sql`
-- fourni — aucune ALTER TABLE n'est donc nécessaire pour elles.
