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
- [Compilation](#compilation)
- [Licence](#licence)
- [Auteurs](#auteurs)
- [Mention](#avertissement-relatif-a-lusage-de-lia)

## Pourquoi ce projet ?

tPlan regroupe les tâches, les échéances et les notes dans un tableau de bord unique. L’application permet d’organiser le travail quotidien et d’adapter l’affichage à ses préférences.

## Fonctionnalités

- Création et suivi de tâches avec description, priorité, catégorie, statut et dates.
- Organisation des tâches en catégories professionnelles et personnelles, avec archivage.
- Affichage des tâches et échéances dans un agenda mensuel.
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
├── main.js                         # Processus principal Electron, fenêtre et stockage JSON
├── package.json                    # Dépendances, commandes et configuration de compilation
├── controller/
│   ├── module.js                   # Sélectionne les services selon la page affichée
│   ├── types.js                    # Structures métier documentées en JSDoc
│   └── services/
│       ├── agenda.js               # Calendrier et affichage des tâches par date
│       ├── bloc-note.js            # Création et gestion des notes
│       ├── dashboard.js            # Tableau de bord, panneaux et intégration Spotify
│       ├── migrate-storage.js      # Migration des données locales
│       ├── personnalisation.js     # Thèmes, couleurs et dispositions
│       ├── preload.js              # API sécurisée entre l’interface et Electron
│       ├── spotify.js              # Lecteur Spotify intégré
│       └── tache.js                # Création, édition, filtres et archivage des tâches
├── views/
│   ├── home.html                   # Page du tableau de bord
│   └── source/
│       ├── agenda.html             # Vue de l’agenda
│       ├── bloc-note.html          # Vue du pense-bête
│       └── tache.html              # Vue des tâches
├── assets/
│   ├── css/                        # Styles généraux et styles des panneaux
│   └── image/                      # Logos et icônes de l’application
├── model/
│   ├── app-data.json               # Données générales de l’application
│   ├── notes.json                  # Notes
│   ├── preferences.json            # Préférences d’affichage
│   └── tasks.json                  # Tâches
├── icon.ico                        # Icône Windows utilisée à la compilation
├── icon.icns                       # Icône macOS utilisée à la compilation
├── icon.png                        # Icône Linux utilisée à la compilation
├── LICENSE                         # Licence du projet
└── README.md
```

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
