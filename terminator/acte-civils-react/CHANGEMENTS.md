# 🆕 Mises à jour — Audit des formulaires, automatisation, édition & Souche

Ce document résume les changements apportés à ta demande. Il complète (sans le remplacer)
le `README.md` général du projet.

---

## 0. V3 — Architecture multi-rôles (Admin / Officier / Secrétaire)

Voir le README pour le détail complet. Résumé :

- Nouveau rôle **Secrétaire** avec compte de connexion propre (email + mot de passe), affectée à un
  **sous-centre** (nouvelle notion, créée par l'administrateur, avec centre de rattachement
  automatique).
- Nouveau **circuit de validation** : acte enregistré par une secrétaire → `en_attente` → approuvé ou
  rejeté par un officier de son sous-centre → seul un acte `validee` est imprimable.
- **Notifications** (sondage 10s) : officier notifié à l'enregistrement, secrétaire notifiée à la
  validation/au rejet.
- **Journal d'activité** (traçabilité) : toutes les opérations, consultables par l'admin (tous
  sous-centres) et l'officier (son sous-centre).
- Migration SQL dédiée : `backend/sql/migration_v3_multirole.sql`. Script alternatif
  `backend/sql/install_demo.sql` pour recréer une base de test complète avec des données de
  démonstration (1 admin, 2 sous-centres, 2 officiers, 2 secrétaires, actes dans les 3 statuts).
- **Correctif** : `deces.officier_etat_civil` et `divorce.officier_etat_civil` étaient déclarés
  `NOT NULL` dans le schéma d'origine ; avec le nouveau workflow ce champ reste vide jusqu'à la
  validation par un officier, il a donc été rendu `NULLABLE` (dans `schema.sql` et via
  `ALTER TABLE ... MODIFY` à la fin de `migration_v3_multirole.sql`).
- Colonnes `officier.prenom_secretaire` / `officier.nom_secretaire` (texte libre) : **dépréciées**,
  remplacées par de vrais comptes secrétaire. Non supprimées automatiquement en base (voir la fin du
  script de migration pour la commande de nettoyage manuelle une fois toutes les données migrées).

---

## 0bis. Scan d'acte existant — pré-remplissage automatique (QR code + OCR)

Nouveau bouton "📷 Scanner" sur les formulaires de naissance (père/mère/témoins) et de mariage
(époux/épouse) : photographier un acte déjà validé par le système pré-remplit automatiquement les
champs correspondants (toujours éditables). Repose sur un QR code désormais ajouté sur une page dédiée
à la fin de chaque PDF généré, décodé côté navigateur, avec un secours OCR (Tesseract.js) pour les
actes imprimés avant cette mise à jour. Voir la section dédiée du README pour le détail.

**⚠️ Nouvelles dépendances à installer** : `qrcode` côté backend, `jsqr` et `tesseract.js` côté
frontend — pensez à relancer `npm install` dans les deux dossiers après avoir récupéré cette version.

---

## 0ter. Scan de CNI — MRZ (Cas 2)

Deuxième mode de scan, complémentaire du Cas 1 : bouton "🪪 Scanner sa CNI" sur Père/Mère (naissance)
et Époux/Épouse (mariage). Lit la zone MRZ au dos de la carte (norme ICAO 9303) après rotation et
recadrage manuels par l'utilisateur, OCR à charset restreint, puis validation par chiffres de contrôle
(checksum) avant application des champs. Voir la section dédiée du README pour le détail complet et
les limites connues de ce prototype (pas de correction de perspective automatique, testé uniquement
avec des données MRZ synthétiques faute d'accès à de vraies cartes).

---

## 1. Champs manquants entre la base de données et les formulaires — CORRIGÉ

En comparant ton dump `daubrice.sql` réel avec le code, deux modules avaient des colonnes en base
jamais collectées par les formulaires (donc jamais remplies, ni affichées sur les PDF alors que
ceux-ci les référençaient déjà) :

**Décès** — 6 champs ajoutés au formulaire, à la fiche détail, et au contrôleur :
`lieu_naissance_defunt`, `situation_matrimoniale`, `profession_defunt`, `domicile_defunt`,
`nom_pere_defunt`, `nom_mere_defunt`.

**Mariage** — 16 champs ajoutés :
`systeme_matrimonial`, `nationalite_epoux`, `document_reference_epoux`, `chef_famille_epoux`,
`temoin_epoux`, `nationalite_epouse`, `document_reference_epouse`, `chef_famille_epouse`,
`temoin_epouse`, `secretaire_etat_civil`, `centre_etat_civil`, `centre_rattachement`,
`lieu_signature`, `date_signature`, `date_mariage_lettres`.

**Bug additionnel corrigé** : `pdf.controller.mariage.js` lisait des noms de colonnes qui
n'existaient pas en base (`a.pere_epoux`, `a.cni_epoux`, `a.domicile_epoux`...) — ces champs
apparaissaient donc toujours vides sur le PDF. Corrigé pour pointer vers les vraies colonnes
(`prenom_pere_epoux`, `document_reference_epoux`, `residence_epoux`...).

**Naissance et Divorce** : déjà cohérents, aucun changement de champs nécessaire.

➡️ Si ta base existante n'a pas encore ces colonnes (normalement si, d'après ton dump fourni),
exécute `backend/sql/schema.sql` sur une base neuve, ou compare avec `daubrice.sql`.

---

## 2. Date d'enregistrement automatique — FAIT

Pour les **4 modules** (naissance, mariage, décès, divorce) :
- À la **création**, le serveur fixe désormais lui-même la date du jour — le champ a été retiré
  des formulaires (affiché en lecture seule : *« Définie automatiquement à la date du jour »*).
- À la **modification**, cette date n'est jamais écrasée (elle reste figée telle qu'enregistrée
  à l'origine).

Aucune action de ta part : c'est transparent.

---

## 3. Administrateur créé automatiquement — FAIT

Nouvelle fonction `backend/utils/ensureAdmin.js`, appelée **automatiquement au démarrage du
serveur** (`server.js`). Elle vérifie si la table `admin` est vide :

- **Si vide** → crée un compte par défaut et l'affiche dans la console :
  ```
  Email         : admin@mairie.cm
  Mot de passe  : Admin@123
  ⚠️  Changez ce mot de passe dès la première connexion.
  ```
- **Si non vide** → ne fait rien (jamais de doublon, jamais recréé après la 1ère fois).

`npm run seed` reste disponible pour un lancement manuel (utilise la même logique).

---

## 4. Modification des actes après enregistrement — FAIT

Le backend supportait déjà `PUT /:id` pour les 4 modules — il manquait l'interface.

- Un bouton **✏️ Modifier** a été ajouté sur chaque fiche détail (naissance, mariage, décès, divorce).
- Il ouvre le même formulaire que la création, pré-rempli, à l'URL `/<module>/:id/modifier`.
- À la sauvegarde, un `PUT` est envoyé (au lieu d'un `POST`) et tu es redirigé vers la fiche détail.
- La date d'enregistrement reste inchangée (voir point 2).

---

## 5. Souche — archivage automatique des actes imprimés — FAIT

**Fonctionnement** : quand tu cliques sur **🖨️ Imprimer l'acte** (ou **Imprimer Extrait** /
**Copie Littérale** pour les naissances) :

1. Une boîte de confirmation apparaît : *« Confirmer l'impression de cet acte ? Une copie sera
   automatiquement archivée dans la souche. »*
2. Si tu confirmes : le PDF s'ouvre normalement dans un nouvel onglet **ET** une copie est
   enregistrée sur le serveur dans `backend/souche/<type>/`, avec une ligne ajoutée dans la
   nouvelle table `souche` (type d'acte, n° d'acte, qui a imprimé, date).
3. Un message de confirmation s'affiche dans l'application.

**Nouvel onglet « 📚 SOUCHE »** dans le menu latéral (juste sous Accueil) : liste tous les actes
archivés, filtrable par type, avec un lien direct vers chaque PDF conservé.

### Mise en place technique
- Table `souche` (voir `backend/sql/migration_v2.sql` pour l'ajouter à ta base existante).
- `backend/middleware/souche.js` : intercepte n'importe quelle réponse PDF pour l'enregistrer sur
  disque, sans dupliquer la logique de génération PDF existante.
- Dossier `backend/souche/` créé automatiquement au premier archivage, servi via `/souche/...`.
- Nouvelles routes (en plus des routes d'impression existantes, inchangées) :
  - `GET /api/deces/:id/acte/souche`
  - `GET /api/mariages/:id/acte/souche`
  - `GET /api/naissances/:id/extrait/souche` et `/copie/souche`
  - `GET /api/divorces/:id/acte/souche`
  - `GET /api/souche` (liste, avec filtre `?type=`)

---

## 🔧 Pour appliquer ces changements sur ta base existante (`daubrice`)

```bash
# 1. Ajoute la table souche (les colonnes deces/mariage sont déjà dans ton dump)
mysql -u root -p daubrice < backend/sql/migration_v2.sql

# 2. Redémarre le backend normalement
cd backend
npm install     # si de nouvelles dépendances ont été ajoutées (aucune ici)
npm run dev
```

Au premier démarrage, si ta table `admin` est vide, un compte par défaut sera créé
automatiquement (voir section 3 ci-dessus) — sinon rien ne change.

## ⚠️ Note sur le fichier ZIP transmis

Le `node_modules` du frontend contenu dans ton zip d'origine avait un lien `vite` cassé
(problème de compression, sans rapport avec le code). Si `npm run build` ou `npm run dev`
échoue avec une erreur `ERR_MODULE_NOT_FOUND` mentionnant `vite/cli.js`, lance simplement :
```bash
cd frontend
rm -rf node_modules
npm install
```
