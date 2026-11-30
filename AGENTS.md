# tPlan — consignes locales

Application scolaire Electron : tâches, agenda, notes et personnalisation.

## Organisation

- `main.js` : fenêtre et échanges IPC du processus principal.
- `controller/` : coordination des données ; `services/` : règles métier, stockage et preload.
- `views/` : pages HTML et scripts ES de l’interface.
- `assets/css/` : styles ; `model/` : données JSON de développement.
- `controller/services/export-zip.js` : ZIP natif des quatre JSON autorisés ; export automatique dans Téléchargements, sans écrasement.
- `controller/types.js` : documentation des structures, sans traitement métier.

## Environnement constaté

Node 26.10.0, npm 11.19.1 ; Electron installé 42.11.8, electron-builder 26.15.3.
`package.json` demande Electron `^42.11.18` : cet écart préexiste à la simplification.
Le processus principal et les services Node utilisent CommonJS ; les scripts des pages utilisent les modules ES.

## Commandes

- `npm start` : application locale ; écrit dans `model/` en développement.
- `npm run build` et `build:mac`, `build:win`, `build:linux` : installateurs electron-builder.
- `npm test` : tests métier, stockage, pont et migration avec Node.
- `npm run test:syntax` : contrôle syntaxique des scripts, sans exécution.
- `npm run test:ui` : parcours Electron, captures et redémarrage sur copie temporaire.
- Aucun lint/typecheck n’est configuré ; ne pas inventer de résultat pour ces commandes.

## Points à préserver

Ne pas modifier les données personnelles de `model/` pour les tests : utiliser un dossier temporaire.
Conserver les clés JSON, les canaux IPC, les identifiants HTML et les classes CSS.
Conserver l’ordre des règles et des imports CSS ; un changement d’espaces HTML peut modifier le rendu.
Ne pas retirer l’isolation Electron, l’échappement HTML ou la file des écritures.
Les icônes, polices et Spotify peuvent dépendre du réseau ; les tests doivent le signaler.
Aucune dépendance nouvelle, aucun commit, push ou déploiement pour la simplification validée.

## Suivi

- [Plan](docs/project/PLAN.md)
- [Tâches](docs/project/TASKS.md)
- [Inventaire](docs/project/FILE_INDEX.md)
- [Guide oral](REVISION_ORAL.md) : architecture, fichiers, fonctions, exemples et questions.
