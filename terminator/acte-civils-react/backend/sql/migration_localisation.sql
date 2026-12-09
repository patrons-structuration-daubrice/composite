-- ============================================================
-- Migration : ajout des colonnes de localisation (centre d'état civil,
-- département, arrondissement, région) sur les actes et le compte admin.
--
-- Objectif : à la déclaration d'un acte, ces informations sont désormais
-- enregistrées automatiquement dans la base à partir du compte de
-- l'officier (ou de l'administrateur) connecté, au lieu d'être des
-- valeurs codées en dur dans les PDF.
--
-- À exécuter une seule fois sur une base existante (ex: `daubrice`).
-- Compatible MariaDB 10.4+ grâce à IF NOT EXISTS.
-- ============================================================

USE daubrice;

ALTER TABLE admin
  ADD COLUMN IF NOT EXISTS centre VARCHAR(100) DEFAULT NULL AFTER photo,
  ADD COLUMN IF NOT EXISTS departement VARCHAR(100) DEFAULT NULL AFTER centre,
  ADD COLUMN IF NOT EXISTS arrondissement VARCHAR(100) DEFAULT NULL AFTER departement,
  ADD COLUMN IF NOT EXISTS region VARCHAR(100) DEFAULT NULL AFTER arrondissement;

ALTER TABLE naissance
  ADD COLUMN IF NOT EXISTS centre VARCHAR(100) DEFAULT NULL AFTER type_declaration,
  ADD COLUMN IF NOT EXISTS departement VARCHAR(100) DEFAULT NULL AFTER centre,
  ADD COLUMN IF NOT EXISTS arrondissement VARCHAR(100) DEFAULT NULL AFTER departement,
  ADD COLUMN IF NOT EXISTS region VARCHAR(100) DEFAULT NULL AFTER arrondissement;

ALTER TABLE mariage
  ADD COLUMN IF NOT EXISTS centre VARCHAR(100) DEFAULT NULL AFTER type_declaration,
  ADD COLUMN IF NOT EXISTS departement VARCHAR(100) DEFAULT NULL AFTER centre,
  ADD COLUMN IF NOT EXISTS arrondissement VARCHAR(100) DEFAULT NULL AFTER departement,
  ADD COLUMN IF NOT EXISTS region VARCHAR(100) DEFAULT NULL AFTER arrondissement;

ALTER TABLE deces
  ADD COLUMN IF NOT EXISTS centre VARCHAR(100) DEFAULT NULL AFTER type_declaration,
  ADD COLUMN IF NOT EXISTS departement VARCHAR(100) DEFAULT NULL AFTER centre,
  ADD COLUMN IF NOT EXISTS arrondissement VARCHAR(100) DEFAULT NULL AFTER departement,
  ADD COLUMN IF NOT EXISTS region VARCHAR(100) DEFAULT NULL AFTER arrondissement;

ALTER TABLE divorce
  ADD COLUMN IF NOT EXISTS centre VARCHAR(100) DEFAULT NULL AFTER type_declaration,
  ADD COLUMN IF NOT EXISTS departement VARCHAR(100) DEFAULT NULL AFTER centre,
  ADD COLUMN IF NOT EXISTS arrondissement VARCHAR(100) DEFAULT NULL AFTER departement,
  ADD COLUMN IF NOT EXISTS region VARCHAR(100) DEFAULT NULL AFTER arrondissement;
