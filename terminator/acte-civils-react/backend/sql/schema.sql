-- ============================================================
-- Base de données : Gestion des Actes Civils (Mairie)
-- Schéma consolidé v3 — Architecture multi-rôles :
--   Administrateur / Officier d'état civil / Secrétaire
-- ------------------------------------------------------------
-- Ce fichier sert pour une INSTALLATION NEUVE (base vide).
-- Si vous avez déjà une base `daubrice` existante (v1/v2), n'exécutez
-- PAS ce fichier : utilisez plutôt les scripts de migration dans l'ordre
-- (migration_localisation.sql, migration_v2.sql,
--  migration_secretaire_impression.sql, puis migration_v3_multirole.sql).
-- ============================================================

CREATE DATABASE IF NOT EXISTS daubrice CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE daubrice;

-- ------------------------------------------------------------
-- Comptes Administrateurs
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS admin (
    idAD INT AUTO_INCREMENT PRIMARY KEY,
    prenom VARCHAR(50) NOT NULL,
    nom VARCHAR(50) NOT NULL,
    telephone VARCHAR(20),
    email VARCHAR(100) UNIQUE NOT NULL,
    mot_de_passe VARCHAR(255) NOT NULL,
    photo VARCHAR(255),
    centre VARCHAR(100) DEFAULT NULL,
    departement VARCHAR(100) DEFAULT NULL,
    arrondissement VARCHAR(100) DEFAULT NULL,
    region VARCHAR(100) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------
-- Sous-centres d'état civil, créés par un administrateur.
-- Le centre de rattachement est automatiquement celui de l'admin créateur.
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
);

-- ------------------------------------------------------------
-- Comptes Officiers d'état civil — affectés à UN sous-centre.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS officier (
    idOFF INT AUTO_INCREMENT PRIMARY KEY,
    sous_centre_id INT DEFAULT NULL,
    prenom VARCHAR(50) NOT NULL,
    nom VARCHAR(50) NOT NULL,
    telephone VARCHAR(20),
    profil VARCHAR(100),
    email VARCHAR(100) UNIQUE NOT NULL,
    adresse VARCHAR(255),
    -- Colonnes conservées pour compatibilité / impression ; resynchronisées
    -- automatiquement depuis le sous-centre affecté.
    centre VARCHAR(100),
    departement VARCHAR(100),
    arrondissement VARCHAR(100),
    region VARCHAR(100),
    mot_de_passe VARCHAR(255) NOT NULL,
    photo VARCHAR(255),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_officier_sous_centre FOREIGN KEY (sous_centre_id) REFERENCES sous_centre (id) ON DELETE SET NULL ON UPDATE CASCADE
);

-- ------------------------------------------------------------
-- Comptes Secrétaires — compte de connexion propre (email + mdp),
-- affectées à UN sous-centre.
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS secretaire (
    idSEC INT AUTO_INCREMENT PRIMARY KEY,
    nom VARCHAR(50) NOT NULL,
    prenom VARCHAR(50) NOT NULL,
    telephone VARCHAR(20) DEFAULT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    mot_de_passe VARCHAR(255) NOT NULL,
    photo VARCHAR(255) DEFAULT NULL,
    sous_centre_id INT NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_secretaire_sous_centre FOREIGN KEY (sous_centre_id) REFERENCES sous_centre (id) ON DELETE CASCADE ON UPDATE CASCADE
);

-- ------------------------------------------------------------
-- Colonnes communes de workflow, ajoutées à chacune des 4 tables d'actes
-- ci-dessous (naissance, mariage, deces, divorce) :
--   sous_centre_id, statut, enregistre_par_type, enregistre_par_nom,
--   id_officier, id_secretaire, valide_par_id, valide_par_nom,
--   date_validation, motif_rejet
-- ------------------------------------------------------------

-- ------------------------------------------------------------
-- Actes de naissance
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS naissance (
    id_auto INT AUTO_INCREMENT PRIMARY KEY,
    id VARCHAR(30) UNIQUE,
    prenom_enfant VARCHAR(50) NOT NULL,
    nom_enfant VARCHAR(50) NOT NULL,
    date_naissance DATE NOT NULL,
    heure_naissance TIME,
    lieu_naissance VARCHAR(100) NOT NULL,
    sexe_enfant ENUM('Masculin', 'Féminin') NOT NULL,
    cabinet_naissance VARCHAR(150),

    prenom_pere VARCHAR(50) NOT NULL,
    nom_pere VARCHAR(50) NOT NULL,
    cni_pere VARCHAR(50),
    profession_pere VARCHAR(50) NOT NULL,
    date_naissance_pere DATE NOT NULL,
    lieu_naissance_pere VARCHAR(100) NOT NULL,
    domicile_pere VARCHAR(150),
    nationalite_pere VARCHAR(50) NOT NULL,

    prenom_mere VARCHAR(50) NOT NULL,
    nom_mere VARCHAR(50) NOT NULL,
    cni_mere VARCHAR(50),
    profession_mere VARCHAR(50) NOT NULL,
    date_naissance_mere DATE NOT NULL,
    lieu_naissance_mere VARCHAR(100) NOT NULL,
    domicile_mere VARCHAR(150),
    nationalite_mere VARCHAR(50) NOT NULL,

    prenom_temoin1 VARCHAR(50) NOT NULL,
    nom_temoin1 VARCHAR(50) NOT NULL,
    profession_temoin1 VARCHAR(50) NOT NULL,
    adresse_temoin1 VARCHAR(100) NOT NULL,

    prenom_temoin2 VARCHAR(50),
    nom_temoin2 VARCHAR(50),
    profession_temoin2 VARCHAR(50),
    adresse_temoin2 VARCHAR(100),

    officier_etat_civil VARCHAR(100),
    secretaire_etat_civil VARCHAR(100) DEFAULT NULL,
    date_enregistrement DATE NOT NULL,
    type_declaration ENUM('Normale', 'Autre') NOT NULL DEFAULT 'Normale',

    centre VARCHAR(100),
    departement VARCHAR(100),
    arrondissement VARCHAR(100),
    region VARCHAR(100),

    sous_centre_id INT DEFAULT NULL,
    statut ENUM('en_attente','validee','rejetee') NOT NULL DEFAULT 'en_attente',
    enregistre_par_type ENUM('administrateur','officier','secretaire') DEFAULT NULL,
    enregistre_par_nom VARCHAR(150) DEFAULT NULL,
    id_officier INT DEFAULT NULL,
    id_secretaire INT DEFAULT NULL,
    valide_par_id INT DEFAULT NULL,
    valide_par_nom VARCHAR(150) DEFAULT NULL,
    date_validation DATETIME DEFAULT NULL,
    motif_rejet VARCHAR(255) DEFAULT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_naissance_sous_centre FOREIGN KEY (sous_centre_id) REFERENCES sous_centre (id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_naissance_officier FOREIGN KEY (id_officier) REFERENCES officier (idOFF) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_naissance_secretaire_v2 FOREIGN KEY (id_secretaire) REFERENCES secretaire (idSEC) ON DELETE SET NULL ON UPDATE CASCADE
);

-- ------------------------------------------------------------
-- Actes de mariage
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS mariage (
    id_auto INT AUTO_INCREMENT PRIMARY KEY,
    id VARCHAR(30) UNIQUE,
    numero_mariage VARCHAR(50),
    lieu_mariage VARCHAR(100) NOT NULL,
    type_mariage ENUM('Civil', 'Autre') NOT NULL,
    date_mariage DATE NOT NULL,
    regime_matrimonial VARCHAR(50) NOT NULL,
    systeme_matrimonial ENUM('Polygamie', 'Monogamie') DEFAULT 'Monogamie',
    montant_dot DECIMAL(15, 2) DEFAULT 0,

    prenom_epoux VARCHAR(50) NOT NULL,
    nom_epoux VARCHAR(50) NOT NULL,
    profession_epoux VARCHAR(50) NOT NULL,
    date_naissance_epoux DATE NOT NULL,
    lieu_naissance_epoux VARCHAR(100) NOT NULL,
    prenom_pere_epoux VARCHAR(50) NOT NULL,
    prenom_mere_epoux VARCHAR(50) NOT NULL,
    residence_epoux VARCHAR(100) NOT NULL,
    nationalite_epoux VARCHAR(50) DEFAULT '',
    document_reference_epoux VARCHAR(100) DEFAULT '',
    chef_famille_epoux VARCHAR(100) DEFAULT '',
    temoin_epoux VARCHAR(100) DEFAULT '',

    prenom_epouse VARCHAR(50) NOT NULL,
    nom_epouse VARCHAR(50) NOT NULL,
    profession_epouse VARCHAR(50) NOT NULL,
    date_naissance_epouse DATE NOT NULL,
    lieu_naissance_epouse VARCHAR(100) NOT NULL,
    prenom_pere_epouse VARCHAR(50) NOT NULL,
    prenom_mere_epouse VARCHAR(50) NOT NULL,
    residence_epouse VARCHAR(100) NOT NULL,
    nationalite_epouse VARCHAR(50) DEFAULT '',
    document_reference_epouse VARCHAR(100) DEFAULT '',
    chef_famille_epouse VARCHAR(100) DEFAULT '',
    temoin_epouse VARCHAR(100) DEFAULT '',

    officier_etat_civil VARCHAR(100),
    secretaire_etat_civil VARCHAR(100) DEFAULT '',
    date_enregistrement DATE NOT NULL,
    type_declaration ENUM('Normale', 'Urgente') NOT NULL DEFAULT 'Normale',
    photo_maries VARCHAR(255),

    centre_etat_civil VARCHAR(150) DEFAULT '',
    centre_rattachement VARCHAR(150) DEFAULT '',
    lieu_signature VARCHAR(100) DEFAULT '',
    date_signature DATE DEFAULT NULL,
    date_mariage_lettres VARCHAR(150) DEFAULT '',

    centre VARCHAR(100),
    departement VARCHAR(100),
    arrondissement VARCHAR(100),
    region VARCHAR(100),

    sous_centre_id INT DEFAULT NULL,
    statut ENUM('en_attente','validee','rejetee') NOT NULL DEFAULT 'en_attente',
    enregistre_par_type ENUM('administrateur','officier','secretaire') DEFAULT NULL,
    enregistre_par_nom VARCHAR(150) DEFAULT NULL,
    id_officier INT DEFAULT NULL,
    id_secretaire INT DEFAULT NULL,
    valide_par_id INT DEFAULT NULL,
    valide_par_nom VARCHAR(150) DEFAULT NULL,
    date_validation DATETIME DEFAULT NULL,
    motif_rejet VARCHAR(255) DEFAULT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_mariage_sous_centre FOREIGN KEY (sous_centre_id) REFERENCES sous_centre (id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_mariage_officier FOREIGN KEY (id_officier) REFERENCES officier (idOFF) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_mariage_secretaire_v2 FOREIGN KEY (id_secretaire) REFERENCES secretaire (idSEC) ON DELETE SET NULL ON UPDATE CASCADE
);

-- ------------------------------------------------------------
-- Actes de décès
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS deces (
    id_auto INT AUTO_INCREMENT PRIMARY KEY,
    id VARCHAR(30) UNIQUE,
    prenom_defunt VARCHAR(50) NOT NULL,
    nom_defunt VARCHAR(50) NOT NULL,
    date_naissance_defunt DATE NOT NULL,
    lieu_naissance_defunt VARCHAR(150) DEFAULT '',
    date_deces DATE NOT NULL,
    lieu_deces VARCHAR(100) NOT NULL,
    sexe_defunt ENUM('Masculin', 'Féminin') NOT NULL,
    situation_matrimoniale VARCHAR(100) DEFAULT '',
    profession_defunt VARCHAR(150) DEFAULT '',
    domicile_defunt VARCHAR(150) DEFAULT '',
    nom_pere_defunt VARCHAR(150) DEFAULT '',
    nom_mere_defunt VARCHAR(150) DEFAULT '',

    prenom_proche VARCHAR(50) NOT NULL,
    nom_proche VARCHAR(50) NOT NULL,
    relation VARCHAR(50) NOT NULL,
    adresse_proche VARCHAR(150) NOT NULL,
    telephone_proche VARCHAR(20) NOT NULL,
    profession_proche VARCHAR(50) NOT NULL,

    prenom_temoin1 VARCHAR(50) NOT NULL,
    nom_temoin1 VARCHAR(50) NOT NULL,
    profession_temoin1 VARCHAR(50) NOT NULL,
    adresse_temoin1 VARCHAR(100) NOT NULL,

    prenom_temoin2 VARCHAR(50),
    nom_temoin2 VARCHAR(50),
    profession_temoin2 VARCHAR(50),
    adresse_temoin2 VARCHAR(100),

    officier_etat_civil VARCHAR(100) DEFAULT NULL,
    secretaire_etat_civil VARCHAR(100) DEFAULT NULL,
    date_enregistrement DATE NOT NULL,
    type_declaration ENUM('Normale', 'Urgente') NOT NULL DEFAULT 'Normale',

    centre VARCHAR(100),
    departement VARCHAR(100),
    arrondissement VARCHAR(100),
    region VARCHAR(100),

    sous_centre_id INT DEFAULT NULL,
    statut ENUM('en_attente','validee','rejetee') NOT NULL DEFAULT 'en_attente',
    enregistre_par_type ENUM('administrateur','officier','secretaire') DEFAULT NULL,
    enregistre_par_nom VARCHAR(150) DEFAULT NULL,
    id_officier INT DEFAULT NULL,
    id_secretaire INT DEFAULT NULL,
    valide_par_id INT DEFAULT NULL,
    valide_par_nom VARCHAR(150) DEFAULT NULL,
    date_validation DATETIME DEFAULT NULL,
    motif_rejet VARCHAR(255) DEFAULT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_deces_sous_centre FOREIGN KEY (sous_centre_id) REFERENCES sous_centre (id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_deces_officier FOREIGN KEY (id_officier) REFERENCES officier (idOFF) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_deces_secretaire_v2 FOREIGN KEY (id_secretaire) REFERENCES secretaire (idSEC) ON DELETE SET NULL ON UPDATE CASCADE
);

-- ------------------------------------------------------------
-- Actes de divorce
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS divorce (
    id_auto INT AUTO_INCREMENT PRIMARY KEY,
    id VARCHAR(30) UNIQUE,
    numero_jugement VARCHAR(50) NOT NULL,
    tribunal VARCHAR(150) NOT NULL,
    date_jugement DATE NOT NULL,
    date_mariage_initial DATE NOT NULL,

    prenom_epoux VARCHAR(50) NOT NULL,
    nom_epoux VARCHAR(50) NOT NULL,
    profession_epoux VARCHAR(50) NOT NULL,

    prenom_epouse VARCHAR(50) NOT NULL,
    nom_epouse VARCHAR(50) NOT NULL,
    profession_epouse VARCHAR(50) NOT NULL,

    motif VARCHAR(255),
    garde_enfants VARCHAR(150),

    officier_etat_civil VARCHAR(100) DEFAULT NULL,
    secretaire_etat_civil VARCHAR(100) DEFAULT NULL,
    date_enregistrement DATE NOT NULL,
    type_declaration ENUM('Normale', 'Urgente') NOT NULL DEFAULT 'Normale',

    centre VARCHAR(100),
    departement VARCHAR(100),
    arrondissement VARCHAR(100),
    region VARCHAR(100),

    sous_centre_id INT DEFAULT NULL,
    statut ENUM('en_attente','validee','rejetee') NOT NULL DEFAULT 'en_attente',
    enregistre_par_type ENUM('administrateur','officier','secretaire') DEFAULT NULL,
    enregistre_par_nom VARCHAR(150) DEFAULT NULL,
    id_officier INT DEFAULT NULL,
    id_secretaire INT DEFAULT NULL,
    valide_par_id INT DEFAULT NULL,
    valide_par_nom VARCHAR(150) DEFAULT NULL,
    date_validation DATETIME DEFAULT NULL,
    motif_rejet VARCHAR(255) DEFAULT NULL,

    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,

    CONSTRAINT fk_divorce_sous_centre FOREIGN KEY (sous_centre_id) REFERENCES sous_centre (id) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_divorce_officier FOREIGN KEY (id_officier) REFERENCES officier (idOFF) ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT fk_divorce_secretaire_v2 FOREIGN KEY (id_secretaire) REFERENCES secretaire (idSEC) ON DELETE SET NULL ON UPDATE CASCADE
);

-- ------------------------------------------------------------
-- Souche : archive des actes imprimés (PDF conservés sur disque)
-- ------------------------------------------------------------
CREATE TABLE IF NOT EXISTS souche (
    id INT AUTO_INCREMENT PRIMARY KEY,
    type_acte ENUM('naissance', 'mariage', 'deces', 'divorce') NOT NULL,
    acte_id VARCHAR(30) NOT NULL,
    chemin_fichier VARCHAR(255) NOT NULL,
    imprime_par VARCHAR(150),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- ------------------------------------------------------------
-- Notifications (officier notifié à l'enregistrement d'un acte par une
-- secrétaire de son sous-centre ; secrétaire notifiée à la validation ou
-- au rejet de son acte).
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
);

-- ------------------------------------------------------------
-- Journal d'activité (traçabilité de toutes les opérations)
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
);

-- ------------------------------------------------------------
-- Compte admin par défaut : email admin@mairie.cm / mdp Admin@123
-- (créé automatiquement au 1er démarrage du serveur si la table admin
--  est vide — voir backend/utils/ensureAdmin.js — ou via `npm run seed`)
-- ------------------------------------------------------------
