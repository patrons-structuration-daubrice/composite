-- ============================================================
-- INSTALLATION COMPLÈTE + DONNÉES DE DÉMONSTRATION
-- Gestion des Actes Civils (Mairie) — architecture v3 multi-rôles
-- ============================================================
-- ⚠️  Ce script RECRÉE la base `daubrice` À PARTIR DE ZÉRO :
--     tout son contenu actuel sera définitivement supprimé.
--     N'exécutez ceci QUE sur une base de test/développement.
--
-- Utilisation :
--   mysql -u root -p < backend/sql/install_demo.sql
--
-- Il crée : le schéma complet (identique à schema.sql) + un jeu de
-- données de démonstration (1 admin, 2 sous-centres, 2 officiers,
-- 2 secrétaires, et plusieurs actes dans différents statuts) pour
-- pouvoir tester immédiatement les 3 rôles et le circuit de validation.
-- ============================================================

DROP DATABASE IF EXISTS daubrice;
CREATE DATABASE daubrice CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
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



-- ============================================================
-- DONNÉES DE DÉMONSTRATION
-- ============================================================
-- Mots de passe en clair (pour vous connecter) — les hashs ci-dessous
-- correspondent exactement à ces mots de passe (bcrypt, 10 rounds) :
--   Administrateur : admin@mairie.cm        / Admin@123
--   Officier 1     : officier1@mairie.cm    / Officier@123   (Sous-centre Yaoundé Centre)
--   Officier 2     : officier2@mairie.cm    / Officier@123   (Sous-centre Yaoundé Nord)
--   Secrétaire 1   : secretaire1@mairie.cm  / Secretaire@123 (Sous-centre Yaoundé Centre)
--   Secrétaire 2   : secretaire2@mairie.cm  / Secretaire@123 (Sous-centre Yaoundé Nord)
-- ============================================================

-- 1) Administrateur
INSERT INTO admin (idAD, prenom, nom, telephone, email, mot_de_passe, centre, departement, arrondissement, region) VALUES
(1, 'Daubrice', 'Tchoffo', '677000000', 'admin@mairie.cm', '$2a$10$ceeiVHM6/1XyD0cyabTsR.aW48FMbRy./I8JED8EBs7Z7dLjCsVOe', 'Centre Principal', 'Mfoundi', 'Yaoundé 1er', 'Centre');

-- 2) Sous-centres (centre de rattachement automatique = celui de l'admin ci-dessus)
INSERT INTO sous_centre (id, nom, region, departement, arrondissement, centre_rattachement, admin_id) VALUES
(1, 'Sous-centre Yaoundé Centre', 'Centre', 'Mfoundi', 'Yaoundé 1er', 'Centre Principal', 1),
(2, 'Sous-centre Yaoundé Nord', 'Centre', 'Mfoundi', 'Yaoundé 2e', 'Centre Principal', 1);

-- 3) Officiers (un par sous-centre)
INSERT INTO officier (idOFF, sous_centre_id, prenom, nom, telephone, profil, email, adresse, centre, departement, arrondissement, region, mot_de_passe) VALUES
(1, 1, 'Jean', 'Mballa', '677000001', 'Officier principal', 'officier1@mairie.cm', 'Yaoundé, Rue 1.234', 'Centre Principal', 'Mfoundi', 'Yaoundé 1er', 'Centre', '$2a$10$HHHD.s.pjhEEYsNwleoLxuqQI1wi4.w4PCmQqseQnY.3H1/hs7Glq'),
(2, 2, 'Alice', 'Ngo Bella', '677000002', 'Officier principal', 'officier2@mairie.cm', 'Yaoundé, Rue 5.678', 'Centre Principal', 'Mfoundi', 'Yaoundé 2e', 'Centre', '$2a$10$HHHD.s.pjhEEYsNwleoLxuqQI1wi4.w4PCmQqseQnY.3H1/hs7Glq');

-- 4) Secrétaires (une par sous-centre)
INSERT INTO secretaire (idSEC, sous_centre_id, prenom, nom, telephone, email, mot_de_passe) VALUES
(1, 1, 'Marie', 'Fotso', '677000010', 'secretaire1@mairie.cm', '$2a$10$1Tg4KvUY2mtt/YViyHHKl.UN5QBRIoJhKk0.cDL5Ia05..m3Ma0oy'),
(2, 2, 'Paul', 'Biya Junior', '677000011', 'secretaire2@mairie.cm', '$2a$10$1Tg4KvUY2mtt/YViyHHKl.UN5QBRIoJhKk0.cDL5Ia05..m3Ma0oy');

-- 5) Actes de naissance — un déjà validé, un en attente, un rejeté
INSERT INTO naissance (
  id, prenom_enfant, nom_enfant, date_naissance, heure_naissance, lieu_naissance, sexe_enfant, cabinet_naissance,
  prenom_pere, nom_pere, cni_pere, profession_pere, date_naissance_pere, lieu_naissance_pere, domicile_pere, nationalite_pere,
  prenom_mere, nom_mere, cni_mere, profession_mere, date_naissance_mere, lieu_naissance_mere, domicile_mere, nationalite_mere,
  prenom_temoin1, nom_temoin1, profession_temoin1, adresse_temoin1,
  officier_etat_civil, secretaire_etat_civil, date_enregistrement, type_declaration,
  centre, departement, arrondissement, region,
  sous_centre_id, statut, enregistre_par_type, enregistre_par_nom, id_officier, id_secretaire, valide_par_id, valide_par_nom, date_validation
) VALUES
('CMR-237-00001', 'Junior', 'Mballa', '2024-01-15', '08:30:00', 'Hôpital Central de Yaoundé', 'Masculin', 'Maternité — Hôpital Central',
  'Jean', 'Mballa', '1234567890123', 'Enseignant', '1990-05-10', 'Yaoundé', 'Yaoundé, Rue 1.234', 'Camerounaise',
  'Sarah', 'Mballa', '9876543210987', 'Infirmière', '1992-03-20', 'Douala', 'Yaoundé, Rue 1.234', 'Camerounaise',
  'Paul', 'Eto', 'Comptable', 'Yaoundé',
  'Jean Mballa', 'Marie Fotso', '2024-01-16', 'Normale',
  'Centre Principal', 'Mfoundi', 'Yaoundé 1er', 'Centre',
  1, 'validee', 'secretaire', 'Marie Fotso', 1, 1, 1, 'Jean Mballa', '2024-01-17 09:00:00'),
('CMR-237-00002', 'Grace', 'Eyenga', '2024-06-02', '14:10:00', 'Clinique de la Paix', 'Féminin', 'Clinique de la Paix',
  'Robert', 'Eyenga', '1112223334445', 'Commerçant', '1988-07-14', 'Yaoundé', 'Yaoundé, Rue 2.345', 'Camerounaise',
  'Chantal', 'Eyenga', '5556667778889', 'Couturière', '1991-09-25', 'Bafoussam', 'Yaoundé, Rue 2.345', 'Camerounaise',
  'André', 'Nkolo', 'Chauffeur', 'Yaoundé',
  NULL, 'Marie Fotso', '2024-06-03', 'Normale',
  'Centre Principal', 'Mfoundi', 'Yaoundé 1er', 'Centre',
  1, 'en_attente', 'secretaire', 'Marie Fotso', NULL, 1, NULL, NULL, NULL),
('CMR-237-00003', 'David', 'Owona', '2024-07-20', '19:45:00', 'Hôpital de District du Nord', 'Masculin', 'Hôpital de District du Nord',
  'Michel', 'Owona', '2223334445556', 'Menuisier', '1985-02-11', 'Yaoundé', 'Yaoundé, Rue 8.901', 'Camerounaise',
  'Brigitte', 'Owona', '6667778889990', 'Ménagère', '1989-12-01', 'Ebolowa', 'Yaoundé, Rue 8.901', 'Camerounaise',
  'Samuel', 'Ateba', 'Agriculteur', 'Yaoundé',
  'Alice Ngo Bella', 'Paul Biya Junior', '2024-07-21', 'Normale',
  'Centre Principal', 'Mfoundi', 'Yaoundé 2e', 'Centre',
  2, 'rejetee', 'secretaire', 'Paul Biya Junior', NULL, 2, 2, 'Alice Ngo Bella', '2024-07-22 10:00:00');

UPDATE naissance SET motif_rejet = 'Certificat médical de naissance manquant.' WHERE id = 'CMR-237-00003';

-- 6) Acte de mariage — validé
INSERT INTO mariage (
  id, lieu_mariage, type_mariage, date_mariage, regime_matrimonial, systeme_matrimonial, montant_dot,
  prenom_epoux, nom_epoux, profession_epoux, date_naissance_epoux, lieu_naissance_epoux, prenom_pere_epoux, prenom_mere_epoux, residence_epoux,
  prenom_epouse, nom_epouse, profession_epouse, date_naissance_epouse, lieu_naissance_epouse, prenom_pere_epouse, prenom_mere_epouse, residence_epouse,
  officier_etat_civil, secretaire_etat_civil, date_enregistrement, type_declaration,
  centre, departement, arrondissement, region,
  sous_centre_id, statut, enregistre_par_type, enregistre_par_nom, id_officier, id_secretaire, valide_par_id, valide_par_nom, date_validation
) VALUES
('CMR-MAR-00001', 'Mairie de Yaoundé 1er', 'Civil', '2024-03-10', 'Communauté des biens', 'Monogamie', 500000,
  'Eric', 'Nono', 'Ingénieur', '1988-04-05', 'Yaoundé', 'Pierre', 'Antoinette', 'Yaoundé, Rue 3.456',
  'Clarisse', 'Mvondo', 'Pharmacienne', '1990-08-19', 'Douala', 'Joseph', 'Bernadette', 'Yaoundé, Rue 3.456',
  'Jean Mballa', 'Marie Fotso', '2024-03-11', 'Normale',
  'Centre Principal', 'Mfoundi', 'Yaoundé 1er', 'Centre',
  1, 'validee', 'secretaire', 'Marie Fotso', 1, 1, 1, 'Jean Mballa', '2024-03-12 08:30:00');

-- 7) Acte de décès — en attente de validation
INSERT INTO deces (
  id, prenom_defunt, nom_defunt, date_naissance_defunt, lieu_naissance_defunt, date_deces, lieu_deces, sexe_defunt,
  situation_matrimoniale, profession_defunt, domicile_defunt, nom_pere_defunt, nom_mere_defunt,
  prenom_proche, nom_proche, relation, adresse_proche, telephone_proche, profession_proche,
  prenom_temoin1, nom_temoin1, profession_temoin1, adresse_temoin1,
  officier_etat_civil, secretaire_etat_civil, date_enregistrement, type_declaration,
  centre, departement, arrondissement, region,
  sous_centre_id, statut, enregistre_par_type, enregistre_par_nom, id_officier, id_secretaire, valide_par_id, valide_par_nom, date_validation
) VALUES
('CMR-DCS-00001', 'Antoine', 'Belinga', '1950-01-01', 'Yaoundé', '2024-08-01', 'Hôpital Général de Yaoundé', 'Masculin',
  'Marié', 'Retraité', 'Yaoundé, Rue 9.012', 'Belinga Sr', 'Marthe Belinga',
  'Sylvie', 'Belinga', 'Fille', 'Yaoundé, Rue 9.012', '677000099', 'Comptable',
  'Georges', 'Ateba', 'Voisin', 'Yaoundé',
  NULL, 'Paul Biya Junior', '2024-08-02', 'Normale',
  'Centre Principal', 'Mfoundi', 'Yaoundé 2e', 'Centre',
  2, 'en_attente', 'secretaire', 'Paul Biya Junior', NULL, 2, NULL, NULL, NULL);

-- 8) Acte de divorce — validé
INSERT INTO divorce (
  id, numero_jugement, tribunal, date_jugement, date_mariage_initial,
  prenom_epoux, nom_epoux, profession_epoux,
  prenom_epouse, nom_epouse, profession_epouse,
  motif, garde_enfants,
  officier_etat_civil, secretaire_etat_civil, date_enregistrement, type_declaration,
  centre, departement, arrondissement, region,
  sous_centre_id, statut, enregistre_par_type, enregistre_par_nom, id_officier, id_secretaire, valide_par_id, valide_par_nom, date_validation
) VALUES
('CMR-DIV-00001', 'JUG-2024-0456', 'Tribunal de Grande Instance du Mfoundi', '2024-05-15', '2015-06-20',
  'Patrice', 'Ekwalla', 'Chauffeur',
  'Odette', 'Ekwalla', 'Coiffeuse',
  'Incompatibilité d\'humeur', 'Garde partagée',
  'Jean Mballa', 'Marie Fotso', '2024-05-16', 'Normale',
  'Centre Principal', 'Mfoundi', 'Yaoundé 1er', 'Centre',
  1, 'validee', 'secretaire', 'Marie Fotso', 1, 1, 1, 'Jean Mballa', '2024-05-17 11:00:00');

-- 9) Quelques notifications de démonstration
INSERT INTO notification (destinataire_type, destinataire_id, sous_centre_id, titre, message, type_acte, acte_id, lu) VALUES
('officier', 1, 1, 'Nouvel acte en attente', 'Marie Fotso a enregistré un acte de naissance (n°CMR-237-00002) en attente de validation.', 'naissance', 'CMR-237-00002', 0),
('officier', 2, 2, 'Nouvel acte en attente', 'Paul Biya Junior a enregistré un acte de décès (n°CMR-DCS-00001) en attente de validation.', 'deces', 'CMR-DCS-00001', 0),
('secretaire', 2, 2, 'Acte rejeté', 'L\'acte de naissance n°CMR-237-00003 a été rejeté par Alice Ngo Bella : Certificat médical de naissance manquant.', 'naissance', 'CMR-237-00003', 0);

-- Réaligne les compteurs AUTO_INCREMENT après ces insertions manuelles
ALTER TABLE admin AUTO_INCREMENT = 2;
ALTER TABLE sous_centre AUTO_INCREMENT = 3;
ALTER TABLE officier AUTO_INCREMENT = 3;
ALTER TABLE secretaire AUTO_INCREMENT = 3;
