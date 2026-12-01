<div align="center">

# 📅 tPlan

**Application de bureau pour organiser ses tâches, son agenda et ses notes dans un espace personnalisable.**

![Plateformes](https://img.shields.io/badge/plateformes-Windows%20%7C%20macOS%20%7C%20Linux-blue)
![Statut](https://img.shields.io/badge/statut-fonctionnel-brightgreen)

![Capture](public/app.webp)

</div>

---

## Sommaire

- [Pourquoi ce projet ?](#pourquoi-ce-projet-)
- [Fonctionnalités](#fonctionnalités)
- [Stack technique](#stack-technique)
- [Démarrage rapide](#démarrage-rapide)
- [Utilisation](#utilisation)
- [Structure du projet](#structure-du-projet)
- [Vérifications et révision](#vérifications-et-révision)
- [Compilation](#compilation)
- [Licence](#licence)
- [Auteurs](#auteurs)
- [Mention](#avertissement-relatif-a-lusage-de-lia)

## Pourquoi ce projet ?

tPlan regroupe les tâches, les échéances et les notes dans un tableau de bord unique. L’application permet d’organiser le travail quotidien et d’adapter l’affichage à ses préférences.

## Fonctionnalités

- Création et suivi de tâches avec description, priorité, catégorie, statut et dates.
- Organisation des tâches en catégories professionnelles et personnelles, avec archivage.
- Affichage des tâches et échéances dans un agenda avec vues semaine, mois et année.
- Bloc-notes pour conserver des notes personnelles.
- Tableau de bord avec panneaux déplaçables et affichage agrandi.
- Personnalisation du thème, de la couleur d’accent et de la disposition des panneaux.
- Intégration facultative d’une playlist Spotify.
- Sauvegarde locale des tâches, notes et préférences.

## Stack technique

| Partie | Technologies |
| --- | --- |
| Application de bureau | Electron, Node.js |
| Interface | HTML, CSS, JavaScript |
| Communication entre processus | Electron IPC et `contextBridge` |
| Stockage | Fichiers JSON locaux |
| Synchronisation | API Google Sheets v4 (REST avec `fetch`) |
| Authentification Google | OAuth 2.0 pour application de bureau avec PKCE |
| Protection des jetons | `safeStorage` d’Electron |
| Icônes | Font Awesome, CoreUI Icons |
| Création des installateurs | electron-builder |

Les données sont stockées dans des fichiers JSON du dossier `model/` en développement. Une fois l’application installée, elles sont conservées dans le dossier utilisateur de l’application pour rester accessibles en écriture.

## Démarrage rapide

### Prérequis

- Node.js et npm.
- Une connexion Internet pour télécharger les dépendances et afficher les bibliothèques d’icônes ainsi que le lecteur Spotify.

### Lancer en local

À la racine du dépôt, installez les dépendances puis démarrez l’application :

```sh
npm install
npm start
```

## Utilisation

Le tableau de bord réunit trois panneaux : l’agenda, les tâches et le pense-bête. Utilisez les commandes de chaque panneau pour le déplacer ou l’agrandir. Le bouton de personnalisation permet de choisir le thème, la couleur d’accent et la disposition des blocs ; les choix sont enregistrés automatiquement.

Les tâches peuvent être créées et organisées depuis le panneau Tâches. Leurs dates et échéances apparaissent dans l’agenda. Le panneau Pense-bête permet de créer et modifier des notes. Le lecteur Spotify est facultatif et s’affiche depuis le bouton Spotify en bas de la fenêtre.

## Structure du projet

```text
.
├── main.js                              # Point d’entrée du processus principal Electron
├── package.json                         # Métadonnées, scripts npm et configuration electron-builder
├── package-lock.json                    # Versions résolues des dépendances npm
├── controller/
│   ├── app-data.js                      # Fonctions du renderer pour lire, écrire et exporter les données
│   ├── bloc-note.js                     # Coordination entre les notes, les services et le stockage
│   ├── preferences.js                   # Lecture et enregistrement des préférences d’affichage
│   ├── spotify.js                       # Enregistrement du lien Spotify et export du convertisseur d’URL
│   ├── tache.js                         # Coordination des tâches, du calendrier et du stockage
│   ├── types.js                         # Définitions JSDoc des structures de données
│   └── services/
│       ├── export-zip.js                # Création ZIP native et enregistrement sans écrasement
│       ├── google-sheets.js             # OAuth Google et synchronisation des quatre onglets
│       ├── migrate-storage.js           # Migration de l’ancien localStorage vers les fichiers JSON
│       ├── notes.js                     # Création, mise à jour et tri des notes
│       ├── preferences.js               # Valeurs par défaut et normalisation des préférences
│       ├── preload.js                   # Pont Electron limité exposé sous window.tplanData
│       ├── spotify.js                   # Validation et conversion d’un lien Spotify en URL intégrable
│       ├── storage.js                   # Initialisation, lecture, diagnostic, file d’écriture et export
│       └── tache.js                     # Règles des tâches, statuts, dates et index de l’agenda
├── views/
│   ├── home.html                        # Fenêtre principale et conteneurs des panneaux
│   ├── scripts/
│   │   ├── agenda.js                    # Affichage et navigation de l’agenda
│   │   ├── bloc-note.js                 # Interface et actions du panneau de notes
│   │   ├── dashboard.js                 # Initialisation et coordination du tableau de bord
│   │   ├── personnalisation.js          # Préférences et connexion Google Sheets
│   │   ├── spotify.js                   # Affichage et commandes du lecteur Spotify
│   │   └── tache.js                     # Interface, formulaires et actions des tâches
│   └── source/
│       ├── agenda.html                  # Structure HTML du panneau agenda
│       ├── bloc-note.html               # Structure HTML du panneau pense-bête
│       └── tache.html                   # Structure HTML du panneau tâches
├── assets/
│   ├── css/
│   │   ├── footer.css                  # Styles de la zone de pied de page
│   │   ├── iframe.css                  # Styles des panneaux intégrés
│   │   ├── main.css                    # Styles de la fenêtre et de la structure générale
│   │   ├── nav.css                     # Styles de navigation
│   │   ├── style.css                   # Feuille de styles principale / assemblage visuel
│   │   └── source/
│   │       ├── agenda.css              # Styles de l’agenda
│   │       ├── bloc-note.css           # Styles du pense-bête
│   │       ├── keyframes.css           # Animations CSS
│   │       ├── media.css               # Adaptations aux tailles d’écran
│   │       └── tache.css               # Styles des tâches
│   └── image/
│       ├── logo.ico                    # Variante ICO du logo
│       ├── logo.png                    # Variante PNG du logo
│       ├── logo_sans_background.png    # Logo PNG sans fond
│       ├── logo_sans_background-bordure.png
│       ├── logo_sans_background-bordure-bold.ico
│       ├── logo_sans_background-bordure-bold.png
│       ├── tplan_logo.ico
│       ├── tplan_logo.png
│       └── tplan_logo_background_removed.png
├── model/
│   ├── app-data.json                   # Données générales, dont le lien Spotify
│   ├── notes.json                      # Notes enregistrées en développement
│   ├── preferences.json                # Préférences enregistrées en développement
│   └── tasks.json                      # Tâches enregistrées en développement
├── public/
│   └── app.webp                        # Capture de l’application utilisée dans le README
├── tests/
│   ├── check-syntax.cjs                # Vérification syntaxique des scripts de l’interface
│   ├── export.test.cjs                 # Tests de création et sauvegarde des archives ZIP
│   ├── interface.cjs                   # Parcours de l’interface Electron sur copie temporaire
│   └── regression.test.cjs             # Tests des règles métier, du stockage et de la migration
├── icon.icns                           # Icône macOS utilisée par la compilation
├── icon.ico                            # Icône Windows et installateur NSIS
├── icon.png                            # Icône Linux
├── .gitignore                          # Fichiers exclus du suivi Git
├── AGENTS.md                           # Consignes de travail propres au dépôt
├── LICENSE                             # Texte de licence du dépôt
├── README.md                           # Présentation, installation et documentation du projet
└── REVISION_ORAL.md                    # Guide de révision de l’architecture et des fonctionnalités
```

### Rôle des principales zones

- **`main.js` — processus principal :** choisit l’emplacement des données (dossier `model/` en développement, dossier utilisateur de l’application après installation), crée la fenêtre, configure Electron et reçoit les demandes IPC. Il vérifie aussi que l’export est demandé depuis la page principale avant de créer l’archive, et coordonne la connexion OAuth Google.
- **`controller/` — coordination côté interface :** fournit aux scripts des pages des fonctions adaptées au domaine. Ces modules relient les actions d’interface au pont Electron et aux règles métier ; ils n’accèdent pas directement au système de fichiers.
- **`controller/services/` — services partagés :** contient les règles de transformation des notes et tâches, la normalisation des préférences, la persistance JSON, la migration, l’export ZIP et la synchronisation Google Sheets. Le preload n’expose que des opérations précises, sans donner accès à Node.js au renderer.
- **`views/` — interface :** `home.html` assemble les panneaux. Les fragments de `source/` portent leur structure ; les modules ES de `scripts/` gèrent les interactions et le rendu.
- **`assets/` — présentation et identité visuelle :** les feuilles CSS sont réparties entre la structure générale et les panneaux ; les images contiennent les variantes du logo utilisées par l’interface et la compilation.
- **`model/` — données locales de développement :** contient les quatre fichiers JSON suivis dans le dépôt. En version installée, les écritures se font dans le répertoire de données utilisateur, pour ne pas dépendre du dossier d’installation.
- **`tests/` — contrôles automatisés :** tests Node pour les services et l’export, contrôle syntaxique des scripts, et parcours de l’interface sur une copie temporaire afin de préserver les données du dépôt.

### Parcours d’une opération

```text
Action dans une page (views/scripts/)
        │
        ▼
Module de coordination (controller/*.js)
        │
        ├── règles et transformations (controller/services/*.js)
        │
        ▼
API limitée du preload (window.tplanData)
        │  IPC : data:read, data:write, data:diagnose, data:export, google-sheets:connect
        ▼
Processus principal (main.js) ──► service de stockage ──► fichiers JSON
                 │ après une sauvegarde réussie
                 └──► service OAuth/Sheets ──► onglet correspondant du tableur
```

Le processus principal est le seul à lire et écrire les fichiers. Les écritures sont mises en file par fichier ; les préférences sont normalisées avant sauvegarde et une mise à jour des tâches peut notifier les panneaux ouverts. L’export ZIP est limité à `notes.json`, `tasks.json`, `preferences.json` et `app-data.json`, et crée un nouveau nom dans Téléchargements si un export du jour existe déjà.

Les scripts d’interface sont des modules ES. Le processus principal, le preload et les services Node utilisent CommonJS (`package.json` définit `"type": "commonjs"`).

## Synchronisation Google Sheets

La synchronisation est unidirectionnelle : après connexion avec le bouton Google situé à côté de Spotify, tPlan envoie ses sauvegardes locales vers les onglets existants `tasks`, `notes`, `preferences` et `app-data` du tableur configuré dans `controller/services/google-sheets.js`. La première connexion synchronise les quatre fichiers JSON. Ensuite, chaque sauvegarde locale remplace les valeurs de l’onglet correspondant ; les modifications faites dans Sheets ne sont pas importées dans tPlan.

Les listes de tâches et de notes utilisent une ligne par élément. Les commentaires des tâches sont stockés comme JSON dans une cellule. Les préférences tiennent sur une ligne, avec les positions de panneaux aplaties. L’onglet `app-data` contient une ligne par propriété, dont le lien Spotify. Aucun CSV n’est produit.

Pour activer OAuth, créez un projet Google Cloud, activez Google Sheets API, puis créez un identifiant OAuth de type **Application pour ordinateur**. Lancez tPlan avec `TPLAN_GOOGLE_CLIENT_ID` défini sur l’identifiant obtenu. Le secret client fourni avec un client OAuth de bureau est un identifiant public (il ne protège pas l’application) ; s’il est renseigné, tPlan le lit depuis `TPLAN_GOOGLE_CLIENT_SECRET`. Sous PowerShell :

```powershell
$env:TPLAN_GOOGLE_CLIENT_ID = "votre-identifiant.apps.googleusercontent.com"
$env:TPLAN_GOOGLE_CLIENT_SECRET = "votre-secret-client"
npm start
```

Cliquez sur le bouton Google à côté de Spotify et autorisez l’accès dans le navigateur. Les jetons sont conservés chiffrés par le stockage sécurisé du système. Le compte connecté doit avoir les droits de modification sur le tableur. Le client OAuth doit être configuré dans Google Cloud avant la connexion ; tant qu’il ne l’est pas, les données restent enregistrées localement, sans synchronisation distante. Le survol du bouton indique l’état ou l’erreur de synchronisation.

## Vérifications et révision

```sh
npm test
npm run test:syntax
npm run test:ui
```

Les tests de l’interface ouvrent Electron sur une copie temporaire et des données fictives.
Ils ne modifient pas le dossier `model/` du projet. Les requêtes Spotify sont bloquées pendant
ces tests ; la lecture réelle dépend du service externe.

Le guide [REVISION_ORAL.md](REVISION_ORAL.md) explique les fichiers, les fonctionnalités,
les fonctions importantes et les notions à préparer pour la présentation.
Le [suivi du projet](docs/project/PLAN.md) précise le périmètre et les vérifications.

## Compilation

La compilation utilise `electron-builder`, déjà déclaré parmi les dépendances du projet. Lancez la commande correspondant à votre plateforme :

```sh
npm run build:win
npm run build:mac
npm run build:linux
```

Pour lancer la compilation détectée automatiquement par electron-builder :

```sh
npm run build
```

## Licence

Ce projet est distribué sous licence MIT. Consultez le fichier [LICENSE](LICENSE) pour en connaître les conditions.

## Auteurs

Projet réalisé par les contributeurs de l’Institut G4 :

- **RIBOTE--MORAL Noa**
- **SMATTI Abdelaziz**
- **MEZA FLOR Luis Fernando**
- **SUBLET Loïc**

## Avertissement relatif à l'usage de l'IA

Les auteurs ont utilisé des outils d’intelligence artificielle générative comme aide au développement, notamment pour certaines tâches complexes ou répétitives. Ils ont examiné et vérifié les contenus générés avant leur intégration au projet et demeurent responsables du code et des choix de conception.
