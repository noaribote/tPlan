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
├── main.js                         # Processus principal Electron et handlers IPC de stockage
├── package.json                    # Dépendances, commandes et configuration de compilation
├── controller/
│   ├── app-data.js                 # Accès du renderer aux données et notifications IPC
│   ├── bloc-note.js                # Coordination notes et accès aux données
│   ├── preferences.js              # Accès aux préférences d’affichage
│   ├── spotify.js                  # Coordination de l’enregistrement du lecteur
│   ├── tache.js                    # Coordination tâches et accès aux données
│   ├── types.js                    # Structures métier documentées en JSDoc
│   └── services/
│       ├── migrate-storage.js      # Migration des données locales
│       ├── notes.js                # Création, mise à jour et tri des notes
│       ├── preload.js              # API sécurisée entre l’interface et Electron
│       ├── preferences.js          # Validation et normalisation des préférences
│       ├── spotify.js              # Validation et conversion du lien Spotify
│       ├── storage.js              # Lecture, diagnostic et écriture des fichiers JSON
│       └── tache.js                # Règles métier et indexation de l’agenda
├── views/
│   ├── home.html                   # Page du tableau de bord
│   ├── scripts/                    # Rendu, DOM et interactions des pages
│   │   ├── agenda.js
│   │   ├── bloc-note.js
│   │   ├── dashboard.js
│   │   ├── personnalisation.js
│   │   ├── spotify.js
│   │   └── tache.js
│   └── source/
│       ├── agenda.html
│       ├── bloc-note.html
│       └── tache.html
├── assets/
│   ├── css/                        # Styles généraux et styles des panneaux
│   └── image/                      # Logos et icônes de l’application
├── model/                          # Données JSON par défaut
├── public/                         # Médias publics, dont la capture du README
├── icon.ico                        # Icône Windows
├── icon.icns                       # Icône macOS
├── icon.png                        # Icône Linux
├── LICENSE
└── README.md
```

Les pages HTML chargent leur script depuis `views/scripts/` comme modules ES. Ces scripts importent les fonctions de coordination depuis `controller/`; les règles métier sans dépendance à l’interface restent dans `controller/services/`. `package.json` reste en CommonJS pour que le processus principal conserve ses `require`. `main.js` garde la création de fenêtre et les handlers IPC; `controller/services/` gère les fichiers JSON et normalise les préférences.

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
