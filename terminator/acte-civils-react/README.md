# Gestion des Actes Civils — React.js + Node.js

Application **React.js (frontend)** + **Node.js / Express (backend API)** + **MySQL**, avec une
architecture **multi-rôles** : **Administrateur**, **Officier d'état civil**, **Secrétaire**.

## 🆕 Architecture v3 — Résumé des changements

Cette version introduit :

1. **3 rôles distincts** au lieu de 2 : Administrateur, Officier, Secrétaire (compte de connexion
   propre, email + mot de passe, plus de simple champ texte).
2. **Sous-centres d'état civil** : un administrateur crée un ou plusieurs sous-centres (nom, région,
   département, arrondissement) ; le **centre de rattachement est automatique** (celui de
   l'administrateur créateur). Chaque officier et chaque secrétaire est affecté à **un seul**
   sous-centre, retrouvé par recherche à la connexion.
3. **Circuit de validation des actes** : une secrétaire enregistre un acte → il apparaît
   `en attente de validation` → un officier **de son sous-centre** l'approuve ou le rejette (avec
   motif) → seul un acte **validé** peut être imprimé. Le nom de l'officier qui valide s'inscrit
   automatiquement sur l'acte (utilisé sur le PDF final) ; le nom de la secrétaire qui a enregistré
   également.
4. **Notifications** : l'officier est notifié (quasi temps réel, par sondage toutes les 10s) quand une
   secrétaire de son sous-centre enregistre un acte ; la secrétaire est notifiée quand son acte est
   validé ou rejeté.
5. **Traçabilité (journal d'activité)** : toute opération (création, modification, suppression,
   validation, rejet, impression, connexion) est journalisée. L'administrateur consulte le journal de
   tous ses sous-centres ; l'officier, celui de son propre sous-centre.
6. **Migration SQL fournie** : `backend/sql/migration_v3_multirole.sql`, rejouable sans risque sur la
   base `daubrice` existante (voir section Migration ci-dessous). `backend/sql/schema.sql` a été
   réécrit pour une **installation neuve** reflétant directement cette architecture finale.

## 🗂️ Structure du projet

```
acte-civils-react/
├── backend/                        API Node.js / Express
│   ├── config/db.js                Connexion MySQL (pool)
│   ├── controllers/                Logique métier
│   │   ├── auth.controller.js      Connexion (3 rôles), profil admin, centre de rattachement
│   │   ├── sousCentre.controller.js  CRUD sous-centres (admin) + recherche publique (login)
│   │   ├── officier.controller.js  CRUD officiers (affectés à un sous-centre)
│   │   ├── secretaire.controller.js CRUD secrétaires (affectées à un sous-centre)
│   │   ├── notification.controller.js Notifications (officier/secrétaire)
│   │   ├── journal.controller.js   Journal d'activité / traçabilité
│   │   ├── naissance/mariage/deces/divorce.controller.js  Fine couche au-dessus de utils/acteController.js
│   │   └── pdf.controller*.js      Génération PDF (inchangé)
│   ├── utils/
│   │   ├── officierInfo.js         Auto-remplissage identité/localisation selon le compte connecté
│   │   ├── workflow.js             Statuts, filtrage par sous-centre, permissions, approve/reject
│   │   ├── acteController.js       Factory partagée par les 4 contrôleurs d'actes
│   │   ├── journal.js              Écriture dans journal_activite
│   │   └── notify.js               Création de notifications
│   ├── middleware/                 Auth JWT (3 rôles) + upload (Multer) + anti-double-impression
│   ├── routes/                     Endpoints REST (routes ci-dessus + 4 types d'actes)
│   ├── sql/
│   │   ├── schema.sql              Schéma complet — installation NEUVE uniquement
│   │   ├── migration_v3_multirole.sql   ⭐ Migration à jouer sur une base EXISTANTE
│   │   └── migration_*.sql         Anciennes migrations (historique v1→v2)
│   ├── uploads/, souche/           Fichiers uploadés / PDF archivés
│   └── server.js                   Point d'entrée
│
└── frontend/                       Application React (Vite)
    └── src/
        ├── api/axios.js            Client HTTP configuré
        ├── context/AuthContext.jsx Contexte d'authentification (générique aux 3 rôles)
        ├── components/
        │   ├── Sidebar.jsx, Topbar.jsx, Layout.jsx, DataTable.jsx, StatCard.jsx
        │   ├── SousCentreSearch.jsx   Combobox de recherche d'un sous-centre (login + formulaires)
        │   ├── NotificationBell.jsx  Cloche de notifications (sondage 10s)
        │   ├── StatutBadge.jsx       Badge de statut d'un acte
        │   └── ApproveBox.jsx        Bloc d'approbation/rejet (officier) sur le détail d'un acte
        ├── pages/
        │   ├── Login.jsx            3 rôles + sélection du sous-centre (officier/secrétaire)
        │   ├── Register.jsx, Dashboard.jsx
        │   ├── naissance/ mariage/ deces/ divorce/     (Liste avec statut, Ajout, Détail avec approbation)
        │   ├── officiers/                              (Liste, Formulaire — admin — sous-centre requis)
        │   ├── secretaires/                             (Liste, Formulaire — admin — sous-centre requis)
        │   ├── sousCentres/                             (Liste en cartes, Formulaire — admin)
        │   ├── journal/JournalList.jsx                  Traçabilité (admin + officier)
        │   └── profil/AdminProfile.jsx                  Édition infos perso (admin, hors mot de passe)
        └── styles/global.css        Feuille de style 100% custom (thème navy, sans Bootstrap)
```

## ✅ Ce qui a changé par rapport à l'original PHP

| Original (PHP) | Nouvelle version (React/Node) |
|---|---|
| Sessions PHP (`$_SESSION`) | JWT stocké dans un cookie `httpOnly` |
| `mysqli` direct dans les pages | API REST + pool `mysql2/promise` |
| TCPDF / FPDF | Génération PDF via `pdfkit` (téléchargement/impression) |
| Bootstrap + jQuery + DataTables | CSS custom (thème repris : bleu marine `#404065`) + composants React |
| Mots de passe en clair | Hachage `bcryptjs` |
| Décès / Divorce / Officiers **factices** (données statiques, aucune table SQL) | **Réellement fonctionnels** : vraies tables SQL + CRUD complet, comme naissance/mariage |
| 2 rôles (Admin / Officier), secrétaire = champ texte sur l'officier | **3 rôles** avec compte propre pour la secrétaire, sous-centres, workflow de validation, notifications, traçabilité |

## 🚀 Installation

### 1. Prérequis
- Node.js ≥ 18
- MySQL (ou MariaDB) démarré localement (XAMPP, WAMP, ou serveur natif)

### 2. Base de données

**Option A — Installation neuve avec données de démonstration (recommandé pour tester rapidement) :**
```bash
mysql -u root -p < backend/sql/install_demo.sql
```
⚠️ Ce script **supprime et recrée entièrement** la base `daubrice` (n'exécutez ceci que sur une base
de test). Il crée le schéma complet **et** un jeu de données prêt à l'emploi : 1 administrateur,
2 sous-centres, 2 officiers, 2 secrétaires, et plusieurs actes dans différents statuts
(`en_attente`, `validee`, `rejetee`) pour tester immédiatement les 3 rôles. Identifiants de connexion
(voir aussi le haut du fichier) :

| Rôle | Email | Mot de passe | Sous-centre |
|---|---|---|---|
| Administrateur | `admin@mairie.cm` | `Admin@123` | — |
| Officier | `officier1@mairie.cm` | `Officier@123` | Sous-centre Yaoundé Centre |
| Officier | `officier2@mairie.cm` | `Officier@123` | Sous-centre Yaoundé Nord |
| Secrétaire | `secretaire1@mairie.cm` | `Secretaire@123` | Sous-centre Yaoundé Centre |
| Secrétaire | `secretaire2@mairie.cm` | `Secretaire@123` | Sous-centre Yaoundé Nord |

**Option B — Installation neuve, base vide (sans données de test) :**
```bash
mysql -u root -p < backend/sql/schema.sql
```
Cela crée la base `daubrice` avec toutes les tables de l'architecture v3, mais sans aucune donnée —
utilisez ensuite `npm run seed` (étape suivante) pour créer uniquement le compte administrateur.

**Base existante (vous avez déjà `daubrice` en v1/v2) — MIGRATION :**
```bash
mysql -u root -p daubrice < backend/sql/migration_v3_multirole.sql
```
Ce script est rejouable sans risque (`IF NOT EXISTS` partout où c'est possible). Lisez les
« Étapes manuelles restantes » commentées à la fin du fichier (affecter les officiers existants à un
sous-centre, etc.).

### 3. Backend

```bash
cd backend
cp .env.example .env
# Éditez .env si nécessaire (mot de passe MySQL, etc.)
npm install
npm run seed     # crée un compte admin par défaut (si aucun admin n'existe)
npm run dev       # démarre l'API sur http://localhost:5000
```

**Compte administrateur créé automatiquement par `npm run seed` :**
- Email : `admin@mairie.cm`
- Mot de passe : `Admin@123`
- Centre : `Centre Principal` (à personnaliser depuis **Mon profil** avant de créer un sous-centre)

### 4. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev       # démarre l'application sur http://localhost:5173
```

### 5. Premiers pas après installation

1. Connectez-vous en tant qu'**Administrateur** avec le compte ci-dessus.
2. Vérifiez/complétez votre **centre d'état civil de rattachement** (menu **Mon profil**).
3. Créez un **sous-centre** (menu **Sous-centres**).
4. Créez un **officier** et une **secrétaire**, tous deux affectés à ce sous-centre.
5. Déconnectez-vous, reconnectez-vous en tant que **Secrétaire** (recherchez le sous-centre créé),
   enregistrez un acte : il apparaît `en attente de validation`.
6. Reconnectez-vous en tant qu'**Officier** du même sous-centre : une notification est visible, l'acte
   apparaît dans le registre avec le statut « en attente », approuvez-le → il devient imprimable.

## 🔑 Fonctionnalités

- **Authentification à 3 rôles** (Administrateur / Officier / Secrétaire), avec sélection du
  sous-centre par recherche pour Officier/Secrétaire.
- **Administrateur** : édite son profil (hors mot de passe), crée/gère des sous-centres, y affecte des
  officiers et des secrétaires (ajout/suppression/modification), consulte la traçabilité de tous les
  sous-centres.
- **Secrétaire** : enregistre les actes (naissance/mariage/décès/divorce), reçoit la confirmation
  « en attente de validation », son nom s'inscrit automatiquement, imprime uniquement les actes déjà
  validés par un officier.
- **Officier** : reçoit une notification quasi temps réel à chaque nouvel acte de son sous-centre,
  visualise le statut de tous les actes de son sous-centre, approuve/rejette (avec motif), son nom
  s'inscrit automatiquement sur les actes qu'il valide, imprime les actes validés, consulte la
  traçabilité de son sous-centre.
- **Actes de naissance / mariage / décès / divorce** : déclaration complète, registre
  consultable/recherchable avec statut, fiche détail avec bloc d'approbation, impression PDF (extrait +
  copie littérale), archivage automatique dans la souche.
- **Tableau de bord** avec statistiques (compteurs, actes en attente, dernières déclarations).

## 🛠️ Build de production

```bash
# Frontend
cd frontend
npm run build        # génère frontend/dist (fichiers statiques prêts à déployer)

# Backend
cd backend
npm start             # lance le serveur en mode production (NODE_ENV=production dans .env)
```

## 📌 Notes techniques

- Les numéros d'actes suivent le même format que l'original (`CMR-237-00001` pour les naissances) ;
  un format équivalent a été introduit pour mariage/décès/divorce (`CMR-MAR-`, `CMR-DCS-`, `CMR-DIV-`).
- Les fichiers uploadés (photos) sont stockés dans `backend/uploads/` et servis via `/uploads/...`.
- Les notifications sont récupérées par **sondage périodique** (10s) plutôt que par WebSocket, pour ne
  pas ajouter de dépendance serveur supplémentaire ; l'effet perçu reste quasi temps réel.
- Aucune librairie CSS tierce (Bootstrap, Tailwind, etc.) n'est utilisée : tout le style vient de
  `frontend/src/styles/global.css`, écrit à la main pour reproduire l'identité visuelle d'origine.


## 📷 Scan d'acte existant (pré-remplissage automatique — Cas 1)

Depuis le formulaire de déclaration de naissance (père, mère, témoin 1, témoin 2) et de mariage
(époux, épouse), un bouton **« 📷 Scanner »** permet de photographier un **acte déjà émis par le
système** (déjà validé par un officier) pour pré-remplir automatiquement les champs correspondants —
toujours modifiables ensuite avant d'enregistrer.

**Fonctionnement :**
1. Chaque PDF généré (naissance, mariage, décès, divorce) contient désormais une **page
   supplémentaire à la fin**, avec un QR code encodant `type:numéro_acte` (ex : `naissance:CMR-237-00001`).
   Ajouté sur une page séparée (plutôt qu'incrusté dans le certificat) pour ne prendre aucun risque de
   chevauchement avec les gabarits positionnés au pixel près.
2. Le navigateur décode ce QR code directement sur la photo (librairie `jsqr`, aucune dépendance
   serveur), quasiment fiable à 100%.
3. Le numéro décodé est envoyé à `GET /api/lookup/acte/:type/:id`, qui ne renvoie les informations
   que si l'acte est **validé** (`statut = 'validee'`) — jamais un acte en attente ou rejeté.
4. **Secours OCR** (`tesseract.js`, exécuté dans le navigateur) : si aucun QR code n'est détecté
   (actes imprimés avant l'ajout du QR code), le système tente de lire directement le numéro d'acte
   imprimé sur la photo, puis fait le même lookup.
5. Dans tous les cas, une **relecture humaine reste obligatoire** avant validation — l'OCR/QR ne
   remplace jamais la vérification par la secrétaire ou l'officier ; les champs pré-remplis restent
   éditables normalement.

**Fichiers clés :** `backend/utils/qrcode.js` (génération du QR + page dédiée dans le PDF),
`backend/controllers/lookup.controller.js` + `backend/routes/lookup.routes.js` (recherche d'acte),
`frontend/src/utils/scanActe.js` (décodage QR + OCR), `frontend/src/components/ScanActeModal.jsx`
(interface de scan, réutilisable).

**Dépendances ajoutées :** `qrcode` (backend), `jsqr` + `tesseract.js` (frontend). `tesseract.js`
télécharge son modèle de langue depuis un CDN au premier scan sans QR détecté — le poste doit donc
avoir accès à Internet à ce moment-là.

**Prochaine étape envisagée (Cas 2, non implémentée)** : scan d'une CNI externe (hors système), avec
détection de la zone MRZ (bande de texte au dos, fiable par checksum) et OCR par zones fixes pour le
reste des champs (nom du père/de la mère, profession…), après calibration sur un échantillon réel de
cartes.

## 🪪 Scan de CNI (pré-remplissage automatique — Cas 2)

En complément du scan d'acte (Cas 1), un second bouton **« 🪪 Scanner sa CNI »** est disponible sur
les sections Père/Mère (naissance) et Époux/Épouse (mariage). Contrairement au Cas 1, il ne s'agit pas
d'un document interne au système mais d'un document externe (CNI) : la lecture repose donc sur la
**zone MRZ** (bande de texte au format normalisé ICAO 9303, visible au dos de la carte), pas sur un
QR code.

**Pourquoi la MRZ plutôt qu'une lecture classique du reste de la carte :** la MRZ utilise un alphabet
restreint (A-Z, 0-9, `<`) et surtout des **chiffres de contrôle intégrés** (checksums), qui permettent
de vérifier automatiquement si la lecture est correcte — sans ce mécanisme, une simple OCR sur une
carte plastifiée (reflets, angle, éclairage) serait nettement moins fiable.

**Étapes du scan (interface `ScanCniModal.jsx`) :**
1. Photo du verso de la carte.
2. **Rotation manuelle** (boutons ⟲/⟳) : la CNI camerounaise a sa MRZ imprimée verticalement le long
   du bord droit (carte en format portrait), il faut donc la remettre à l'horizontale avant lecture.
3. **Recadrage manuel** (glisser un rectangle) sur les 3 lignes de la MRZ uniquement — un recadrage
   serré améliore considérablement la fiabilité de l'OCR, bien plus qu'une lecture de la carte entière.
4. **OCR à charset restreint** (`tesseract.js`, alphabet limité à `A-Z0-9<`, mode "bloc de texte
   unique") sur la zone recadrée.
5. **Validation par chiffres de contrôle** (norme ICAO 9303, poids 7-3-1) : chaque champ sensible
   (numéro de document, date de naissance, date d'expiration) est marqué ✅ ou ⚠️ selon que son
   checksum correspond ou non — en cas d'échec, l'utilisateur est invité à revérifier ou recadrer à
   nouveau, mais peut tout de même appliquer les champs après relecture (jamais bloquant).
6. Les champs retrouvés (nom, prénoms, date de naissance, nationalité, n° de document → CNI) sont
   appliqués au formulaire, toujours éditables ensuite.

**Fichiers clés :** `frontend/src/utils/mrz.js` (parseur + calcul et vérification des chiffres de
contrôle ICAO 9303, testé avec des données synthétiques), `frontend/src/components/ScanCniModal.jsx`
(interface rotation/recadrage/OCR).

**Limites connues de ce prototype, à valider sur des cartes réelles :**
- Aucune détection automatique des 4 coins de la carte (pas de correction de perspective) : la photo
  doit être prise à peu près à plat, le recadrage manuel compense le reste.
- Le champ « Nationalité » n'est traduit en toutes lettres que pour le code `CMR` → `Camerounaise` ;
  les autres codes ISO sont affichés tels quels.
- Testé uniquement avec des données MRZ synthétiques (checksums calculés à la main) faute d'accès à de
  vraies cartes dans cet environnement — une phase de test avec de vrais scans reste recommandée avant
  un déploiement à grande échelle, en particulier pour ajuster l'ergonomie du recadrage si besoin.

### ✅ Validation sur une vraie CNI (résultats du test)

Le pipeline (recadrage → rotation → Tesseract avec charset `A-Z0-9<` et mode bloc de texte → parseur
MRZ) a été testé sur la photo d'une **vraie CNI camerounaise** (avec l'accord de son titulaire) :
nom, prénoms, dates de naissance et d'expiration, n° CNI et **tous les chiffres de contrôle** ont été
lus correctement. Enseignements :
- Le **n° de CNI imprimé** au dos (ex: `AB06609374`) n'est PAS le « numéro de document » de la MRZ
  (identifiant interne à 9 chiffres) : il se trouve dans la zone « données optionnelles » de la
  ligne 1. Le parseur l'expose sous `printedCardNumber` et c'est lui qui remplit le champ CNI.
- Correction d'un bug de siècle sur la date d'expiration (2036 était lu 1936) et ajout d'une
  validation de plausibilité des dates (mois/jour impossibles → `null`).
- Une seconde carte testée (visiblement un spécimen, MRZ sans chiffres de contrôle) est correctement
  rejetée : tous les checksums remontent `false`, l'interface affiche ⚠️ au lieu de faire confiance.
- Le QR code de la CNI est une signature numérique en Base32 (1074 caractères) : inexploitable sans la
  spécification et les clés du DGSN, il est donc volontairement ignoré.

### 🪪 Scan de CNI — 2e étape : texte imprimé du verso (lieu de naissance, profession, parents)

Après la lecture de la MRZ, un bouton **« ➕ Lire aussi lieu de naissance, profession, parents »**
permet de recadrer le bloc de texte imprimé du verso (de « NOM DU PÈRE » à « NUMÉRO CNI »). Les champs
sont repérés par leurs **étiquettes imprimées** (pas par des positions fixes, qu'une photo de travers
décale) : `frontend/src/utils/cniBack.js`.

- Remplit : lieu de naissance, profession (père/mère en naissance, époux/épouse en mariage) et, pour
  un mariage, les prénoms des parents de l'époux/de l'épouse (le premier mot, le nom de famille, est
  retiré : « MOUKAT ANDRE » → « ANDRE »).
- **Aucun chiffre de contrôle sur ce texte** : l'interface le signale et demande une relecture. Sur la
  carte de test, la lecture était exacte avec un recadrage correct ou large ; avec un recadrage trop
  serré, des champs manquent (visible, sans risque) et le n° CNI a été mal lu une fois (`0` lu `N`) :
  ce numéro est donc vérifié (format 2 lettres + 8-9 chiffres) et n'est utilisé qu'à défaut de celui
  de la MRZ, qui, lui, est contrôlé.
- **Limite du chiffre de contrôle ICAO** : une lettre et un chiffre dont les valeurs diffèrent d'un
  multiple de 10 (ex : `6` et `G`) sont indiscernables. Le numéro de document et les dates sont donc
  rejetés s'ils contiennent une lettre.
- **Tests automatiques** : `npm test` (dans `frontend/`) — données fictives calquées sur la structure
  réelle observée.
