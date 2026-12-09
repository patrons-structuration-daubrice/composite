-- ============================================================
-- Migration : secrétaires assignées aux officiers + anti-doublon
-- d'impression (souche remplacée si l'acte a été modifié).
--
-- À exécuter UNE FOIS sur ta base existante `daubrice`
-- (phpMyAdmin > onglet SQL, ou `mysql -u root -p daubrice < ce_fichier.sql`).
-- Écrit avec IF NOT EXISTS partout : rejouable sans risque.
-- ============================================================

USE daubrice;

-- ------------------------------------------------------------
-- 1) Secrétaire assignée à un officier (nom + prénom uniquement,
--    la secrétaire n'a pas de compte de connexion propre : elle
--    est juste rattachée à l'officier qui déclare les actes).
-- ------------------------------------------------------------
ALTER TABLE officier
  ADD COLUMN IF NOT EXISTS prenom_secretaire VARCHAR(50) DEFAULT NULL AFTER region,
  ADD COLUMN IF NOT EXISTS nom_secretaire VARCHAR(50) DEFAULT NULL AFTER prenom_secretaire;

-- ------------------------------------------------------------
-- 2) Colonne secretaire_etat_civil sur les actes qui ne l'avaient
--    pas encore (mariage l'a déjà).
-- ------------------------------------------------------------
ALTER TABLE naissance
  ADD COLUMN IF NOT EXISTS secretaire_etat_civil VARCHAR(100) DEFAULT NULL AFTER officier_etat_civil;

ALTER TABLE deces
  ADD COLUMN IF NOT EXISTS secretaire_etat_civil VARCHAR(100) DEFAULT NULL AFTER officier_etat_civil;

ALTER TABLE divorce
  ADD COLUMN IF NOT EXISTS secretaire_etat_civil VARCHAR(100) DEFAULT NULL AFTER officier_etat_civil;

-- ------------------------------------------------------------
-- 3) updated_at sur les 4 tables d'actes : nécessaire pour savoir
--    si un acte a été modifié depuis sa dernière impression
--    (souche.created_at). MySQL/MariaDB ne permet d'ajouter la
--    clause ON UPDATE qu'une fois par requête ALTER par colonne,
--    donc on fait chaque table séparément.
-- ------------------------------------------------------------
ALTER TABLE naissance
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at;

ALTER TABLE mariage
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at;

ALTER TABLE deces
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at;

ALTER TABLE divorce
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP AFTER created_at;

-- ------------------------------------------------------------
-- Rappel du fonctionnement (voir backend/middleware/souche.js) :
--  - 1ère impression d'un acte -> archivée normalement dans `souche`.
--  - Nouvelle impression du MÊME acte, non modifié depuis -> bloquée (409).
--  - Nouvelle impression après une modification (updated_at plus récent
--    que la dernière ligne souche) -> l'ancien fichier + l'ancienne ligne
--    souche sont supprimés, puis remplacés par la nouvelle impression.
-- ============================================================
