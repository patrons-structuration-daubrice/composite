-- ============================================================
-- MIGRATION V3 — Architecture multi-rôles (Admin / Officier / Secrétaire)
-- ============================================================
-- Objectif :
--   1) Ajouter un vrai 3e rôle "Secrétaire" avec compte de connexion propre
--      (email + mot de passe), au lieu du simple nom/prénom texte rattaché
--      à un officier.
--   2) Ajouter la notion de "Sous-centre d'état civil" : un administrateur
--      peut créer plusieurs sous-centres (région, département,
--      arrondissement, nom), chacun rattaché automatiquement à son propre
--      centre d'état civil. Officiers et secrétaires sont affectés à un
--      sous-centre (et un seul).
--   3) Ajouter le circuit de validation des actes :
--      secrétaire enregistre -> statut "en_attente" -> officier du même
--      sous-centre approuve ou rejette -> statut "validee" / "rejetee".
--      Seuls les actes "validee" peuvent être imprimés.
--   4) Ajouter les notifications (officier notifié quand une secrétaire
--      de son sous-centre enregistre un acte, secrétaire notifiée quand
--      son acte est validé/rejeté).
--   5) Ajouter un journal d'activité pour la traçabilité (listing de
--      toutes les opérations, consultable par l'admin sur tous les
--      sous-centres, et par l'officier sur son propre sous-centre).
--
-- Ce script est ÉCRIT POUR ÊTRE REJOUABLE SANS RISQUE (IF NOT EXISTS
-- partout où c'est possible) sur la base `daubrice` existante (dump
-- fourni, MariaDB 10.4+). À exécuter UNE FOIS, par exemple :
--   mysql -u root -p daubrice < backend/sql/migration_v3_multirole.sql
-- ou via l'onglet SQL de phpMyAdmin.
-- ============================================================

USE daubrice;

-- ------------------------------------------------------------
-- 1) Table des SOUS-CENTRES d'état civil
--    Créés par un administrateur ; le centre de rattachement est
--    automatiquement celui de l'administrateur qui les crée.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sous_centre (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nom VARCHAR(150) NOT NULL,
    region VARCHAR(100) NOT NULL,
    departement VARCHAR(100) NOT NULL,
    arrondissement VARCHAR(100) NOT NULL,
    centre_rattachement VARCHAR(150) DEFAULT NULL,
    admin_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_sous_centre_admin FOREIGN KEY (admin_id) REFERENCES admin (idAD) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 2) Table des SECRÉTAIRES — compte de connexion propre, rattachées
--    à un sous-centre (email + mot de passe, comme officier/admin).
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS secretaire (
    idSEC INT AUTO_INCREMENT PRIMARY KEY,
    nom VARCHAR(50) NOT NULL,
    prenom VARCHAR(50) NOT NULL,
    telephone VARCHAR(20) DEFAULT NULL,
    email VARCHAR(100) NOT NULL,
    mot_de_passe VARCHAR(255) NOT NULL,
    photo VARCHAR(255) DEFAULT NULL,
    sous_centre_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    UNIQUE KEY email (email),
    CONSTRAINT fk_secretaire_sous_centre FOREIGN KEY (sous_centre_id) REFERENCES sous_centre (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 3) OFFICIER : rattachement à un sous-centre (remplace les champs
--    texte centre/departement/arrondissement/region saisis à la main,
--    qui restent en base pour compatibilité mais sont désormais
--    resynchronisés automatiquement depuis le sous-centre affecté).
--    Les colonnes prenom_secretaire/nom_secretaire sont dépréciées
--    (remplacées par de vrais comptes secrétaire ci-dessus) mais ne
--    sont PAS supprimées, pour ne rien casser si du code externe les lit
--    encore.
-- ------------------------------------------------------------
ALTER TABLE officier
  ADD COLUMN IF NOT EXISTS sous_centre_id INT DEFAULT NULL AFTER idOFF;

-- Ajout de la contrainte de clé étrangère (ignorée si elle existe déjà —
-- MariaDB ne supporte pas ADD CONSTRAINT IF NOT EXISTS, donc on protège
-- avec une procédure conditionnelle).
SET @fk_exists := (
  SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
  WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = 'officier' AND CONSTRAINT_NAME = 'fk_officier_sous_centre'
);
SET @sql := IF(@fk_exists = 0,
  'ALTER TABLE officier ADD CONSTRAINT fk_officier_sous_centre FOREIGN KEY (sous_centre_id) REFERENCES sous_centre (id) ON DELETE SET NULL ON UPDATE CASCADE',
  'SELECT 1'
);
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- ------------------------------------------------------------
-- 4) Colonnes de WORKFLOW + SOUS-CENTRE communes aux 4 tables d'actes
--    (naissance, mariage, deces, divorce) :
--      - sous_centre_id      : sous-centre d'où provient l'acte
--      - statut               : en_attente / validee / rejetee
--      - enregistre_par_type  : qui a saisi l'acte (secretaire/officier/administrateur)
--      - enregistre_par_nom   : nom complet de la personne qui a saisi l'acte
--      - valide_par_id        : idOFF de l'officier qui a validé
--      - valide_par_nom       : nom complet de l'officier qui a validé
--      - date_validation      : date/heure de la validation
--      - motif_rejet          : motif en cas de rejet par l'officier
--
--    Les colonnes `id_officier` / `id_secretaire` existent déjà sur ces
--    4 tables dans le dump fourni : on les conserve, mais `id_secretaire`
--    pointe désormais vers `secretaire.idSEC` (et plus vers officier),
--    donc on doit supprimer son ancienne contrainte FK vers `officier`
--    puis la recréer vers `secretaire`.
--
--    Par défaut, les actes déjà existants (saisis avant cette migration)
--    sont considérés comme déjà validés (statut = 'validee'), pour ne pas
--    bloquer leur impression rétroactivement.
-- ------------------------------------------------------------

DELIMITER //
CREATE PROCEDURE IF NOT EXISTS _migrate_acte_table(IN p_table VARCHAR(64))
BEGIN
  SET @t := p_table;

  SET @sql := CONCAT('ALTER TABLE ', @t, '
    ADD COLUMN IF NOT EXISTS sous_centre_id INT DEFAULT NULL AFTER region,
    ADD COLUMN IF NOT EXISTS statut ENUM(''en_attente'',''validee'',''rejetee'') NOT NULL DEFAULT ''validee'' AFTER sous_centre_id,
    ADD COLUMN IF NOT EXISTS enregistre_par_type ENUM(''administrateur'',''officier'',''secretaire'') DEFAULT NULL AFTER statut,
    ADD COLUMN IF NOT EXISTS enregistre_par_nom VARCHAR(150) DEFAULT NULL AFTER enregistre_par_type,
    ADD COLUMN IF NOT EXISTS valide_par_id INT DEFAULT NULL AFTER enregistre_par_nom,
    ADD COLUMN IF NOT EXISTS valide_par_nom VARCHAR(150) DEFAULT NULL AFTER valide_par_id,
    ADD COLUMN IF NOT EXISTS date_validation DATETIME DEFAULT NULL AFTER valide_par_nom,
    ADD COLUMN IF NOT EXISTS motif_rejet VARCHAR(255) DEFAULT NULL AFTER date_validation');
  PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

  -- Retire l'ancienne contrainte id_secretaire -> officier si elle existe
  SET @old_fk := (
    SELECT CONSTRAINT_NAME FROM information_schema.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = @t AND CONSTRAINT_NAME = CONCAT('fk_', @t, '_secretaire')
  );
  SET @sql := IF(@old_fk IS NOT NULL,
    CONCAT('ALTER TABLE ', @t, ' DROP FOREIGN KEY ', @old_fk),
    'SELECT 1'
  );
  PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

  -- Recrée id_secretaire -> secretaire.idSEC
  SET @new_fk := (
    SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = @t AND CONSTRAINT_NAME = CONCAT('fk_', @t, '_secretaire_v2')
  );
  SET @sql := IF(@new_fk = 0,
    CONCAT('ALTER TABLE ', @t, ' ADD CONSTRAINT fk_', @t, '_secretaire_v2 FOREIGN KEY (id_secretaire) REFERENCES secretaire (idSEC) ON DELETE SET NULL ON UPDATE CASCADE'),
    'SELECT 1'
  );
  PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

  -- Ajoute la FK sous_centre_id -> sous_centre.id si absente
  SET @sc_fk := (
    SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = DATABASE() AND TABLE_NAME = @t AND CONSTRAINT_NAME = CONCAT('fk_', @t, '_sous_centre')
  );
  SET @sql := IF(@sc_fk = 0,
    CONCAT('ALTER TABLE ', @t, ' ADD CONSTRAINT fk_', @t, '_sous_centre FOREIGN KEY (sous_centre_id) REFERENCES sous_centre (id) ON DELETE SET NULL ON UPDATE CASCADE'),
    'SELECT 1'
  );
  PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
END //
DELIMITER ;

CALL _migrate_acte_table('naissance');
CALL _migrate_acte_table('mariage');
CALL _migrate_acte_table('deces');
CALL _migrate_acte_table('divorce');

DROP PROCEDURE IF EXISTS _migrate_acte_table;

-- Correctif : `officier_etat_civil` était NOT NULL sur deces/divorce dans le
-- schéma d'origine. Avec le nouveau workflow, ce champ reste vide tant
-- qu'un officier n'a pas validé l'acte (rempli automatiquement à la
-- validation, voir utils/workflow.js) : il doit donc être NULLABLE, sinon
-- l'enregistrement d'un décès/divorce par une secrétaire échoue.
ALTER TABLE deces MODIFY officier_etat_civil VARCHAR(100) DEFAULT NULL;
ALTER TABLE divorce MODIFY officier_etat_civil VARCHAR(100) DEFAULT NULL;

-- Renseigne enregistre_par_nom / valide_par_nom des actes déjà existants
-- à partir des anciens champs officier_etat_civil (le mieux qu'on puisse
-- déduire rétroactivement), pour ne pas laisser ces colonnes vides.
UPDATE naissance SET valide_par_nom = officier_etat_civil, enregistre_par_nom = COALESCE(secretaire_etat_civil, officier_etat_civil), enregistre_par_type = 'administrateur' WHERE statut = 'validee' AND valide_par_nom IS NULL;
UPDATE mariage   SET valide_par_nom = officier_etat_civil, enregistre_par_nom = COALESCE(secretaire_etat_civil, officier_etat_civil), enregistre_par_type = 'administrateur' WHERE statut = 'validee' AND valide_par_nom IS NULL;
UPDATE deces     SET valide_par_nom = officier_etat_civil, enregistre_par_nom = COALESCE(secretaire_etat_civil, officier_etat_civil), enregistre_par_type = 'administrateur' WHERE statut = 'validee' AND valide_par_nom IS NULL;
UPDATE divorce   SET valide_par_nom = officier_etat_civil, enregistre_par_nom = COALESCE(secretaire_etat_civil, officier_etat_civil), enregistre_par_type = 'administrateur' WHERE statut = 'validee' AND valide_par_nom IS NULL;

-- ------------------------------------------------------------
-- 5) Table des NOTIFICATIONS
--    - un officier est notifié quand une secrétaire de son sous-centre
--      enregistre un nouvel acte ;
--    - une secrétaire est notifiée quand son acte est validé ou rejeté.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS notification (
    id INT AUTO_INCREMENT PRIMARY KEY,
    destinataire_type ENUM('administrateur', 'officier', 'secretaire') NOT NULL,
    destinataire_id INT NOT NULL,
    sous_centre_id INT DEFAULT NULL,
    titre VARCHAR(150) NOT NULL,
    message VARCHAR(255) NOT NULL,
    type_acte ENUM('naissance', 'mariage', 'deces', 'divorce') DEFAULT NULL,
    acte_id VARCHAR(30) DEFAULT NULL,
    lu TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    KEY idx_destinataire (destinataire_type, destinataire_id, lu)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- 6) Table du JOURNAL D'ACTIVITÉ (traçabilité)
--    Toutes les opérations effectuées (création, modification,
--    suppression, validation, rejet, impression, connexion) sont
--    journalisées ici avec l'auteur, le sous-centre concerné, etc.
--    - L'admin peut lister toutes les opérations de tous les sous-centres.
--    - L'officier peut lister les opérations de son propre sous-centre.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS journal_activite (
    id INT AUTO_INCREMENT PRIMARY KEY,
    auteur_type ENUM('administrateur', 'officier', 'secretaire') NOT NULL,
    auteur_id INT NOT NULL,
    auteur_nom VARCHAR(150) NOT NULL,
    action VARCHAR(50) NOT NULL,
    type_acte ENUM('naissance', 'mariage', 'deces', 'divorce') DEFAULT NULL,
    acte_id VARCHAR(30) DEFAULT NULL,
    sous_centre_id INT DEFAULT NULL,
    details VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    KEY idx_sous_centre (sous_centre_id),
    KEY idx_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- FIN DE LA MIGRATION.
--
-- Étapes MANUELLES restantes après exécution de ce script :
--  1) Chaque administrateur doit renseigner/vérifier son propre centre
--     (centre, departement, arrondissement, region sur sa fiche `admin`)
--     avant de créer des sous-centres, car le "centre de rattachement"
--     d'un sous-centre est automatiquement recopié depuis l'admin créateur.
--  2) Créer au moins un sous-centre (table `sous_centre`) via
--     l'interface Admin > Sous-centres.
--  3) Affecter chaque officier existant à un sous-centre :
--       UPDATE officier SET sous_centre_id = <id_du_sous_centre> WHERE idOFF = <id>;
--  4) Créer les comptes secrétaires (table `secretaire`) via
--     l'interface Admin > Secrétaires, en les affectant à un sous-centre.
--  5) Les colonnes `officier.prenom_secretaire` / `officier.nom_secretaire`
--     ne sont plus utilisées par l'application (remplacées par de vrais
--     comptes secrétaire) ; elles peuvent être supprimées manuellement une
--     fois la migration des données terminée :
--       ALTER TABLE officier DROP COLUMN prenom_secretaire, DROP COLUMN nom_secretaire;
-- ============================================================
