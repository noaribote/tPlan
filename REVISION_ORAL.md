# Réviser et présenter tPlan

Ce guide suit le code simplifié. Il permet de préparer une partie précise ou de suivre
une action à travers plusieurs fichiers. Les noms historiques des fonctions publiques,
clés JSON, classes CSS et identifiants HTML restent compatibles avec le projet initial.

## 1. Présenter le projet en une minute

> tPlan est une application de bureau réalisée avec Electron. Elle regroupe un
> gestionnaire de tâches, un agenda et un bloc-notes. L’utilisateur peut personnaliser
> son espace et afficher un lecteur Spotify. L’interface utilise HTML, CSS et JavaScript.
> Les données restent dans des fichiers JSON locaux. Le JavaScript de l’interface
> demande au processus principal de lire ou d’enregistrer ces fichiers.

Le projet ne comporte ni serveur distant pour les tâches, ni base de données SQL,
ni système de comptes. Spotify, certaines polices et les icônes utilisent des ressources
externes. L’organisation sépare l’affichage, les règles de gestion et le stockage.

## 2. Architecture et démarrage

Electron fournit un processus principal et des pages web affichées dans une fenêtre.
Le processus principal dispose des outils Node.js pour accéder aux fichiers. Les pages
manipulent le DOM, c’est-à-dire les éléments HTML affichés à l’utilisateur.

Le chemin d’une sauvegarde est le suivant :

```text
Formulaire HTML
  → script de views/scripts/
  → contrôleur de controller/
  → app-data.js
  → window.tplanData, exposé par preload.js
  → message IPC
  → main.js
  → storage.js
  → fichier JSON
```

Les services métier, par exemple `controller/services/tache.js`, calculent et préparent
les données sans connaître la page HTML. Ils peuvent ainsi être testés sans ouvrir la fenêtre.

Au démarrage :

1. `package.json` indique que le point d’entrée est `main.js`.
2. Electron devient prêt ; `initializeApplication()` crée les fichiers absents.
3. Les préférences sont lues, normalisées et sauvegardées.
4. `createWindow()` crée la fenêtre et charge `views/home.html`.
5. Le preload expose `window.tplanData` aux pages.
6. La page importe la migration, le tableau de bord et la personnalisation.
7. Les trois iframes chargent leurs propres pages et scripts.
8. Les scripts lisent les données et construisent l’affichage.

`Promise.all()` dans l’accueil charge les deux modules indépendants du tableau de bord et
de la personnalisation en parallèle. Les promesses représentent leurs chargements ;
`await` attend leur ensemble sans bloquer le processus principal.

Une iframe est une page à l’intérieur d’une autre page. Ici, les panneaux Agenda,
Tâches et Pense-bête possèdent chacun leur HTML, leur script et leurs styles.

Attention : importer `migrate-storage.js` déclenche sa fonction asynchrone.
L’import terminé ne garantit pas que toutes les écritures de migration sont terminées :
ce fonctionnement existant n’a pas été transformé en nouvelle architecture de démarrage.

## 3. Se repérer dans chaque fichier

L’inventaire administratif complet est dans [FILE_INDEX.md](docs/project/FILE_INDEX.md).
Voici comment expliquer les fichiers pendant l’oral.

### Electron, contrôleurs et services

| Fichier | Explication simple |
| --- | --- |
| `main.js` | Prépare le stockage, crée la fenêtre et reçoit les demandes IPC. |
| `controller/app-data.js` | Regroupe les accès au pont : lire, écrire, exporter, diagnostiquer et écouter les tâches. |
| `controller/tache.js` | Lit et sauvegarde les tâches ; réexporte leurs règles métier. |
| `controller/bloc-note.js` | Lit et sauvegarde les notes ; réexporte les fonctions de création, modification et tri. |
| `controller/preferences.js` | Lit les préférences ou transmet les champs modifiés. |
| `controller/spotify.js` | Enregistre le lien Spotify sans effacer les autres données de l’application. |
| `controller/types.js` | Décrit les objets dans des commentaires JSDoc. Ces descriptions ne valident pas les données à l’exécution. |
| `controller/services/tache.js` | Gère les objets tâche, leurs dates, leur progression, leur tri et leur répartition dans l’agenda. |
| `controller/services/notes.js` | Nettoie les textes des notes, conserve leurs identifiants et prépare leurs dates de modification. |
| `controller/services/preferences.js` | Remplace les préférences inconnues par des valeurs par défaut et vérifie les places des panneaux. |
| `controller/services/spotify.js` | Analyse l’URL et construit son chemin `/embed/` si le domaine est accepté. |
| `controller/services/preload.js` | Expose une API limitée aux pages grâce à `contextBridge`. |
| `controller/services/storage.js` | Crée, lit, écrit et diagnostique les fichiers ; ordonne les sauvegardes, diffuse les tâches et lit les originaux pour l’export. |
| `controller/services/export-zip.js` | Assemble un ZIP sans compression et l’enregistre sans remplacer les exports existants. |
| `controller/services/migrate-storage.js` | Récupère les anciennes données de `localStorage` sans remplacer les listes JSON déjà remplies. |

### Pages et scripts d’affichage

| Fichier | Explication simple |
| --- | --- |
| `views/home.html` | Contient le tableau de bord, les trois iframes, les préférences et les commandes flottantes. |
| `views/source/tache.html` | Contient les formulaires et les modèles HTML des tâches et commentaires, ainsi que les archives. |
| `views/source/agenda.html` | Contient les commandes, les filtres et la zone que le calendrier remplit. |
| `views/source/bloc-note.html` | Contient la liste des notes et les dialogues d’édition et suppression. |
| `views/scripts/tache.js` | Relie les actions de l’utilisateur aux règles métier puis reconstruit les cartes. |
| `views/scripts/agenda.js` | Produit les vues semaine, mois et année et gère le zoom, les filtres et le défilement. |
| `views/scripts/bloc-note.js` | Crée les cartes des notes et traite leurs formulaires. |
| `views/scripts/dashboard.js` | Gère le déplacement et l’agrandissement des panneaux, ainsi que les commandes Spotify. |
| `views/scripts/personnalisation.js` | Applique le thème et la couleur aux documents locaux, puis sauvegarde les choix. |
| `views/scripts/spotify.js` | Charge le lien intégré dans le lecteur et déclenche la sauvegarde du lien saisi. |

### Feuilles de style

| Fichier | Explication simple |
| --- | --- |
| `assets/css/style.css` | Importe les autres feuilles globales et définit la base du tableau de bord. |
| `assets/css/main.css` | Organise la grille, les panneaux, leurs commandes et leur agrandissement. |
| `assets/css/nav.css` | Définit la fenêtre de personnalisation, les thèmes, les couleurs et les aperçus. |
| `assets/css/footer.css` | Place les boutons flottants et le lecteur Spotify. |
| `assets/css/iframe.css` | Conserve une ancienne règle pour `section`, importée par la page d’accueil, qui n’a actuellement pas de section. Elle ne met pas en forme l’intérieur des iframes. |
| `assets/css/source/tache.css` | Met en forme les tâches, listes à cocher, statuts, formulaires et archives. |
| `assets/css/source/agenda.css` | Met en forme les cases, semaines, mini-mois et barre de défilement de l’agenda. |
| `assets/css/source/bloc-note.css` | Met en forme les notes, les boutons et leurs dialogues. |
| `assets/css/source/media.css` | Adapte l’affichage aux petites largeurs et réduit les animations si le système le demande. |
| `assets/css/source/keyframes.css` | Décrit les étapes des animations d’ouverture et de déplacement. |

### Données, configuration et ressources

| Fichier ou groupe | Explication simple |
| --- | --- |
| `model/tasks.json` | Liste des tâches sauvegardées en développement. |
| `model/notes.json` | Liste des notes sauvegardées en développement. |
| `model/preferences.json` | Thème, couleur, disposition et positions des panneaux. |
| `model/app-data.json` | Autres réglages de l’application, notamment le lien Spotify. |
| `package.json` | Nom, point d’entrée, commandes npm, dépendances et configuration de compilation. |
| `package-lock.json` | Versions précises des dépendances ; il est généré par npm et n’a pas été modifié ici. |
| `.gitignore` | Liste les fichiers que Git ne doit pas suivre. |
| `README.md` | Présente le projet et les commandes pour l’utiliser. |
| `LICENSE` | Contient le texte de licence existant. |
| `icon.icns`, `icon.ico`, `icon.png` | Icônes utilisées pour les applications macOS, Windows et Linux. |
| `assets/image/logo*`, `assets/image/tplan_logo*` | Variantes d’images et d’icônes du projet. Leurs noms exacts sont dans l’inventaire. |
| `public/app.webp` | Capture affichée dans le README. |
| `tests/regression.test.cjs` | Vérifie les calculs, données, sauvegardes, erreurs et migrations avec Node. |
| `tests/check-syntax.cjs` | Vérifie que les scripts sont grammaticalement valides sans les exécuter. |
| `tests/interface.cjs` | Ouvre une copie temporaire dans Electron et teste les interactions avec des données fictives. |
| `AGENTS.md` | Explique les conventions et précautions locales pour intervenir sur le dépôt. |
| `docs/project/PLAN.md` | Garde le périmètre validé et les critères de fin. |
| `docs/project/TASKS.md` | Suit l’avancement et les validations des étapes. |
| `docs/project/FILE_INDEX.md` | Recense les fichiers et leurs responsabilités. |
| `REVISION_ORAL.md` | Ce guide de révision et de présentation. |

`node_modules/` contient le code des dépendances. Les sorties de compilation et l’archive
locale `tPlan rendu.zip` ne sont pas des sources à expliquer ligne par ligne.

## 4. Comprendre les données et les variables

### Une tâche

```js
{
  id: "oral-1",
  name: "Préparer l’oral",
  description: "Relire le projet et répéter",
  priority: "urgent",
  category: "professionnel",
  status: "in-progress",
  start: "2026-11-30",
  end: "2026-12-02",
  deadline: "2026-12-03",
  comments: [
    { text: "Relire le guide", done: true },
    { text: "Répéter", done: false }
  ],
  archive: false
}
```

`id` permet de retrouver une tâche même si son titre change. `comments` contient la liste
à cocher. Chaque commentaire possède son propre texte et un booléen `done`.
Le `status` de la tâche et les cases cochées sont deux informations différentes.
La progression de la checklist ne modifie pas automatiquement le statut.

Une note contient `id`, `title`, `content` et `updatedAt`. Son horodatage est enregistré
en texte ISO puis présenté avec une date et une heure françaises.

Les préférences contiennent `theme`, `color`, `grid` et `positions`. Les clés restent
en anglais pour préserver les fichiers existants. Les positions sont `left`, `top-right`
et `bottom-right`. Chaque position ne peut appartenir qu’à un panneau.

### Variables à savoir expliquer

| Variable | Rôle |
| --- | --- |
| `mainWindow` | Référence de la fenêtre Electron. |
| `modelDirectory` | Dossier dans lequel les JSON sont enregistrés. |
| `dataFiles` | Associe une clé autorisée à son nom de fichier. |
| `pendingWrites` | Garde la dernière promesse d’écriture de chaque fichier. |
| `tasks`, `notes` | Listes actuellement utilisées par leurs pages. |
| `taskList`, `notesList` | Éléments HTML qui reçoivent les cartes. |
| `taskTemplate`, `commentTemplate` | Modèles HTML clonés pour créer de nouveaux éléments. |
| `editingTaskId`, `editingNoteId` | Identifient l’élément actuellement modifié. |
| `deletingTaskId`, `deletingNoteId` | Identifient l’élément concerné par la confirmation. |
| `confirmingArchive` | Indique si la confirmation valide et archive, plutôt qu’elle ne supprime. |
| `previousTasks`, `previousNotes` | Anciennes listes réutilisées si certaines sauvegardes échouent. |
| `tasksLoadPromise`, `notesLoadPromise` | Représentent l’opération de chargement ; ce ne sont pas des booléens garantissant la réussite. |
| `calendarState` | Vue active et date de référence du calendrier. |
| `savedTasks` | Tâches disponibles pour construire l’agenda. |
| `tasksByDate` | Objet qui associe chaque date aux tâches à afficher ce jour-là. |
| `todayKey`, `dateKey` | Dates sous forme `YYYY-MM-DD`, utilisées comme clés de recherche. |
| `receivedTaskUpdate` | Évite qu’une ancienne lecture écrase une notification plus récente dans l’agenda. |
| `scrollbarDrag` | Position de départ du pointeur et du défilement pendant un déplacement. |
| `editModeEnabled`, `draggedPanel` | État du mode éditeur et panneau en cours de déplacement. |
| `selectedTheme`, `selectedColor` | Choix courants à appliquer à l’accueil et aux panneaux. |

Les constantes `PRIORITY_LABEL`, `CATEGORY_LABEL` et `STATUS_LABEL` associent les valeurs
internes à leurs textes français. `PRIORITY_ORDER` donne leur ordre de tri.
`CALENDAR_VIEWS` fixe l’ordre semaine, mois, année ; son indice sert au zoom.

## 5. Fonctionnement des tâches

### Créer et modifier

`openTaskDialog()` remet le formulaire à zéro. En modification, il recopie les valeurs
de la tâche et recrée les lignes de checklist. `editingTaskId` distingue création et édition.

À l’envoi du formulaire, le script :

1. Empêche le rechargement de la page avec `event.preventDefault()`.
2. Vérifie les champs HTML et la cohérence des dates.
3. Refuse un nom ou une description composés seulement d’espaces.
4. Parcourt les lignes de checklist et ignore les textes vides.
5. Vérifie que la tâche modifiée existe encore.
6. Construit un objet avec `createTaskRecord()`.
7. Utilise `upsertTask()` pour remplacer la tâche ou l’ajouter.
8. Sauvegarde, reconstruit l’affichage et ferme le dialogue.

Le bouton est temporairement désactivé pour ce formulaire pendant la sauvegarde.
En cas d’échec, la liste précédente est rétablie pour cette opération.

### Trier et afficher

`sortTasks()` trie une copie : d’abord les échéances les plus proches, ensuite la priorité.
Une tâche sans échéance vient après les tâches qui en ont une. À égalité d’échéance,
les urgentes passent avant les moyennes, puis les standards.

`renderTasks()` sépare tâches actives et archivées, trie ces deux listes, vide les zones
HTML et ajoute une carte par tâche. `createTaskElement()` clone le `<template>`, remplit
les textes, les dates et la checklist. `createArchivedTaskElement()` adapte la carte
archivée et désactive les commandes qui ne doivent plus être utilisées.

### Statut, checklist et progression

`getStatus()` renvoie un statut valide ou `todo` par défaut. `updateTaskStatus()` prépare
une copie portant le nouveau statut. Le script sauvegarde ensuite les données.

`getProgress()` compte les cases terminées et calcule :

```text
nombre de cases cochées / nombre total de cases × 100
```

Une case cochée sur deux donne 50 %. Sans checklist, cette fonction renvoie `null` :
la page n’affiche pas de barre et laisse le bouton de validation disponible.
Avec une checklist, le bouton apparaît à 100 %, ou si le statut est déjà `done`.

### Archiver, rétablir et supprimer

L’archivage simple via l’icône conserve le statut. La validation avec confirmation
archive la tâche et passe son statut à `done`. Rétablir retire l’archivage sans remettre
le statut à zéro. Supprimer retire définitivement la tâche de la liste sauvegardée.
Annuler la confirmation ne modifie aucune donnée.

## 6. Fonctionnement de l’agenda

`getAgendaIndex()` parcourt les tâches non archivées. Pour chacune, il prépare les jours
de sa période, ajoute l’échéance si elle n’est pas déjà présente, puis range une petite
fiche d’affichage dans `tasksByDate`.

Exemple : une tâche du 30 novembre au 2 décembre apparaît les trois jours.
Une échéance le 3 décembre ajoute une quatrième occurrence. Si l’échéance est le
2 décembre, il n’y a qu’une occurrence ce jour-là, marquée comme échéance.

Le calendrier utilise des dates locales. Pour avancer, le code construit le jour suivant
avec `new Date(année, mois, jour + 1)`, sans supposer que chaque journée dure 24 heures.
Les mois JavaScript vont de 0 à 11 : novembre vaut 10.

`renderCalendar()` choisit le HTML à construire selon `calendarState.view` :

- `createWeekHtml()` affiche sept colonnes avec les titres des tâches.
- `createMonthHtml()` affiche les semaines complètes du mois, avec des jours voisins.
- `createMiniMonthHtml()` construit un petit mois pour la vue annuelle ; les points
  représentent les catégories présentes.

`getVisibleTasks()` applique les cases Professionnel et Personnel. Le tri par date
est une préparation de données, tandis que les filtres décident de leur visibilité.

`shiftCalendar()` avance d’une semaine, d’un mois ou d’une année selon la vue.
`zoomCalendar()` change d’indice dans `CALENDAR_VIEWS` et peut cibler un jour ou un mois.
Le zoom par molette s’applique aux pointeurs de bureau et est espacé de 350 ms.

`updateCalendarScrollbar()` calcule la taille et la position du curseur selon le rapport
entre hauteur visible et hauteur totale. `ResizeObserver` relance ce calcul quand une
zone change de taille. `requestAnimationFrame` attend le prochain affichage pour mesurer.

Quand le stockage sauvegarde les tâches, il diffuse `data:tasks-changed` aux panneaux.
L’agenda reçoit la liste et se reconstruit sans devoir recharger toute l’application.

## 7. Fonctionnement des notes

`renderNotes()` vide la liste puis crée un article par note : titre, texte, date et boutons.
`textContent` permet de conserver les retours à la ligne et d’afficher les balises comme
un simple texte. Le CSS `white-space: pre-wrap` rend les sauts de ligne visibles.

`openNoteDialog()` prépare la création ou la modification. `createNote()` retire les
espaces au début et à la fin des textes et ajoute un identifiant et un horodatage.
`updateNote()` garde les autres propriétés de la note et remplace les champs modifiés.
Les nouvelles notes sont ajoutées en tête ; modifier une note ne la déplace pas.
`sortNotes()` est disponible dans le service, mais la page actuelle ne l’appelle pas.

La suppression utilise un dialogue distinct. Après confirmation, le code construit une
liste sans la note choisie. Si sa sauvegarde échoue, l’ancienne liste est rétablie.

Attention : toutes les opérations ne gèrent pas un échec de la même façon. Par exemple,
la sauvegarde d’une case cochée journalise son erreur, tandis que la suppression rétablit
la liste précédente. Ce comportement existant ne doit pas être présenté comme une garantie
de retour arrière général pour toutes les actions.

## 8. Tableau de bord, personnalisation et Spotify

`setPanelExpanded()` ajoute ou retire la classe `expanded`. Le CSS change alors la place
et la taille du panneau. `switchExpandedPanel()` cherche le panneau courant et choisit
le suivant ; le modulo permet de revenir au début de la liste.

En mode éditeur, le code mémorise le panneau saisi avec `pointerdown`. Il utilise
`setPointerCapture()` pour continuer à recevoir les événements du pointeur.
`document.elementFromPoint()` retrouve le panneau survolé. À la fin du déplacement,
les deux panneaux échangent leurs classes de position et `savePanelPositions()` sauvegarde.

`applyTheme()`, `applyColor()` et `applyLayout()` modifient des attributs `data-*`.
Les sélecteurs CSS correspondants appliquent les styles. `applyIframeTheme()` ajoute la
feuille de thème aux documents locaux et recopie le thème et la couleur. L’iframe Spotify
est extérieure ; son contenu ne peut pas être personnalisé de cette façon.
`normalizePreferences()` refuse les choix inconnus et les positions en double.

`toSpotifyEmbedUrl()` analyse le lien avec `URL`, vérifie le domaine `open.spotify.com`,
retire les morceaux de chemin vides et prépare le préfixe `/embed/`.
`chargerSpotify()` met ce lien dans `src` et demande la sauvegarde du lien original.
La validation locale ne garantit pas que la playlist existe ni que Spotify acceptera
sa lecture : cela dépend du service externe et du réseau.

## 9. Stockage, migration et fonctions importantes

| Fonction | Ce qu’il faut expliquer |
| --- | --- |
| `ensureDataFiles()` | Crée le dossier puis uniquement les fichiers absents, avec des valeurs initiales. |
| `read()` | Choisit le fichier, attend sa lecture, analyse le JSON et normalise les préférences. |
| `write()` | Attend l’écriture précédente du même fichier, fusionne les préférences si besoin, écrit un temporaire puis le renomme. |
| `diagnose()` | Fournit un état des lectures et des erreurs ; son indicateur `writable` historique n’est pas un véritable test des droits. |
| `migrateStorage()` | Lit les anciennes valeurs, sauvegarde celles à reprendre et retire les anciennes clés seulement après réussite. |
| `createTaskRecord()` | Prépare les champs d’une tâche et retire les espaces des textes. |
| `upsertTask()` | Remplace les tâches portant l’identifiant recherché ou ajoute une nouvelle tâche. |
| `removeTask()` | Crée une liste en conservant les identifiants différents de celui à supprimer. |
| `updateTaskComment()` | Prépare une copie dans laquelle une seule case change. |
| `updateTaskArchive()` | Change uniquement l’indicateur d’archivage. |
| `archiveTask()` | Archive la tâche choisie et fixe son statut à `done`. |
| `validateTaskDates()` | Produit des messages pour les dates de début, fin et échéance incompatibles. |
| `findTaskById()` | Cherche une tâche avec une boucle et renvoie la première correspondance. |
| `checkDates()` | Applique les messages métier aux champs HTML avec `setCustomValidity()`. |
| `escapeHtml()` | Remplace les caractères HTML spéciaux avant d’insérer un titre dans le calendrier. |
| `initializeTasks()`, `initializeNotes()` | Chargent les données et donnent un diagnostic si la lecture échoue. |

En développement, le stockage utilise `model/` dans le projet. Dans une application
installée, il utilise le dossier utilisateur fourni par Electron : les fichiers empaquetés
ne sont pas un emplacement adapté aux écritures de données.

Une `Map` associe ici une clé de fichier à une promesse de sauvegarde. Si deux changements
de préférences arrivent rapidement, la seconde écriture attend la première puis relit
les préférences. Elle peut ainsi ajouter la couleur sans perdre le thème précédent.

Le fichier `.tmp` est écrit avant le remplacement du JSON principal. Cela évite de
remplacer ce dernier par un contenu partiellement écrit pendant une sauvegarde ordinaire.
Ce mécanisme n’est pas une sauvegarde historique ni une garantie contre toutes les pannes.

## 10. Notions indispensables

- **Variables et constantes** : `let` pour une valeur réaffectée, `const` pour une référence
  qui reste la même. Un objet déclaré avec `const` peut encore changer de propriétés.
- **Tableau** : liste ordonnée de tâches, notes ou éléments HTML.
- **Objet** : propriétés nommées décrivant une tâche ou une préférence.
- **Boucles et conditions** : parcourir chaque élément et décider de le conserver ou modifier.
- **Fonction et retour** : recevoir des paramètres, effectuer un traitement et renvoyer un résultat.
- **DOM** : représentation de la page ; `querySelector`, `createElement`, `append` et `textContent` la manipulent.
- **Événement** : clic, saisie ou déplacement qui déclenche une fonction.
- **Délégation d’événements** : un gestionnaire sur la liste traite les clics de ses descendants,
  même quand les cartes viennent d’être reconstruites.
- **JSON** : format texte ; `JSON.stringify()` prépare la sauvegarde, `JSON.parse()` relit les valeurs.
- **Modules** : `import` et `export` pour les pages ; `require` et `module.exports` côté Node.
- **Promesse** : représente une opération dont le résultat arrivera plus tard.
- **`async` et `await`** : rendent la suite d’opérations asynchrones plus facile à suivre.
- **`try/catch/finally`** : traitement normal, erreur, puis nettoyage comme réactiver un bouton.
- **Copie et mutation** : `tasks.slice()` copie une liste ; `{ ...task }` copie les propriétés
  d’un objet. La copie est superficielle : ses objets imbriqués peuvent rester partagés.
- **`Object.assign(task, updatedTask)`** : met à jour l’objet existant ; cela diffère de créer une copie.
- **IPC** : échange de messages entre processus Electron, utilisé pour lire et sauvegarder.
- **CSS Grid et Flexbox** : organisation de la grille et alignement des cartes ou boutons.
- **Variables CSS** : `--accent` contient une valeur réutilisée avec `var(--accent)`.
- **Cascade** : ordre, importance et précision des sélecteurs déterminent la règle appliquée.
- **Media queries** : règles conditionnelles selon la largeur ou les préférences système.
- **Accessibilité** : labels, dialogues, focus, `aria-pressed`, `aria-expanded` et barre de progression.

`sort()` reçoit une fonction de comparaison : résultat négatif pour placer le premier
élément avant le second, positif pour l’inverse, zéro pour les considérer égaux.
Les chaînes de dates complètes `YYYY-MM-DD` se comparent dans l’ordre chronologique
pour les valeurs habituelles enregistrées par les champs de date.

## 11. Points difficiles à expliquer honnêtement

**Pourquoi garder les promesses ?** La lecture des fichiers n’est pas immédiate. Le code
doit attendre les résultats et gérer les erreurs sans bloquer toute la fenêtre.

**Pourquoi garder quelques copies avec `...` ?** Elles conservent toutes les propriétés
existantes sans modifier l’objet d’origine. Elles traitent aussi correctement une propriété
JSON appelée `__proto__`, contrairement à certaines copies naïves vers un objet vide.
Les modifications suivent ensuite des affectations explicites.

**Pourquoi y a-t-il des fonctions dans d’autres fonctions ?** Un gestionnaire de clic
utilise les variables de la carte créée autour de lui. Cette possibilité s’appelle une
fermeture. Par exemple, le bouton Modifier d’une note garde accès à cette note.

**Que signifie `{ recursive: true }` pour un dossier ?** C’est une option de Node qui crée
également les dossiers parents nécessaires. Le projet n’écrit pas de fonction qui s’appelle
elle-même : les traitements des tâches et des dates utilisent des boucles.

**Pourquoi les expressions régulières pour les dates ?** Elles reconnaissent le préfixe
année-mois-jour et en extraient les trois nombres. `Date` garde le comportement existant
de normalisation des valeurs débordantes ; ce n’est pas un validateur universel de dates.

**Pourquoi des caractères `%3C` dans le CSS ?** Ce sont des images SVG encodées dans une
URL. `%3C` représente `<`. Les chaînes décrivent les petites formes des aperçus de disposition.
Elles restent longues afin de conserver les images et leur fonctionnement existants.

**Pourquoi le style d’une iframe est-il séparé ?** Chaque iframe est un document avec sa
propre feuille de style. La personnalisation transmet donc explicitement les mêmes choix
aux documents locaux.

**Pourquoi `contextIsolation` ?** Le preload et la page utilisent des contextes séparés.
`contextBridge` expose seulement les opérations prévues. Le pont ne transmet pas l’événement
IPC brut aux fonctions de la page. Ces protections ne remplacent pas un audit complet
des entrées et des messages reçus par le processus principal.

## 12. Questions possibles des enseignants

1. **Pourquoi Electron ?** Pour afficher une interface web dans une application de bureau
   et utiliser Node.js pour le stockage local.
2. **Où commence le programme ?** Dans `main.js`, indiqué par `package.json`.
3. **Pourquoi trois iframes ?** Chaque panneau charge sa page, son script et ses styles.
4. **Où sont les données ?** Dans les JSON de `model/` en développement, dans le dossier
   utilisateur de l’application une fois installée.
5. **Pourquoi pas `localStorage` ?** C’est l’ancien stockage ; une migration reprend ses
   valeurs dans les JSON utilisés par la version actuelle.
6. **Qu’est-ce qu’un contrôleur ?** Un fichier qui coordonne l’accès aux données et expose
   les opérations utiles à la page.
7. **Quelle différence entre service et script de vue ?** Le service traite les données ;
   le script de vue manipule aussi les éléments HTML et les événements.
8. **Pourquoi un identifiant plutôt que le titre ?** Deux tâches peuvent partager un titre
   et le titre peut changer.
9. **Comment se fait le tri ?** Échéance d’abord, priorité ensuite ; la liste d’origine n’est
   pas réordonnée par `sortTasks()`.
10. **Comment calcule-t-on 67 % ?** Deux cases sur trois donnent environ 66,67 %, arrondis à 67.
11. **Une tâche à 100 % devient-elle automatiquement terminée ?** Non, la checklist et le
    statut sont indépendants ; la validation avec archivage fixe le statut à `done`.
12. **Archiver et supprimer sont-ils équivalents ?** Non : une archive reste dans les données
    et peut être rétablie ; une suppression retire la tâche.
13. **Comment l’agenda connaît-il les changements ?** Le stockage envoie une notification
    IPC après l’écriture des tâches.
14. **Pourquoi convertir un mois en indice ?** L’objet `Date` utilise 0 pour janvier et 11
    pour décembre.
15. **Pourquoi ajouter un jour avec `Date` ?** Cela respecte les changements de mois,
    d’année et les journées locales de durées différentes.
16. **Comment évite-t-on les doublons d’échéance ?** Le code vérifie si la date est déjà
    dans la liste des jours de la tâche.
17. **Pourquoi `textContent` ?** Pour afficher le texte de l’utilisateur sans exécuter ses
    éventuelles balises HTML.
18. **Pourquoi l’agenda utilise-t-il aussi `escapeHtml()` ?** Son affichage est construit
    avec des chaînes HTML ; les titres doivent donc être échappés.
19. **À quoi sert `event.preventDefault()` ?** À empêcher l’action habituelle du formulaire
    ou d’un événement quand le script gère lui-même son comportement.
20. **À quoi sert `closest()` ?** À retrouver la carte ou le bouton autour de l’élément
    réellement cliqué, par exemple une icône dans un bouton.
21. **Pourquoi sauvegarder dans un temporaire ?** Pour préparer le contenu complet avant
    de remplacer le fichier principal.
22. **Pourquoi attendre l’écriture précédente ?** Pour éviter que deux modifications du même
    fichier se chevauchent et perdent une partie des changements.
23. **Comment changer le thème ?** Les scripts changent `data-theme`, puis les sélecteurs
    et variables CSS appliquent la palette.
24. **Pourquoi vérifier le domaine Spotify ?** Pour accepter les liens du service attendu
    avant de construire l’URL du lecteur.
25. **Les commentaires JSDoc imposent-ils des types ?** Non, ils documentent les données ;
    ils ne rendent pas JavaScript strictement typé.
26. **Comment prouvez-vous que la simplification fonctionne ?** Avec les tests Node, les
    parcours Electron, la persistance, les comparaisons de données et les captures.
27. **Avez-vous testé la lecture réelle de Spotify ?** Non. Les tests bloquent ses requêtes ;
    ils vérifient la validation du lien, le `src` du lecteur et la sauvegarde.
28. **Avez-vous utilisé de l’IA ?** Répondre honnêtement : elle a aidé à simplifier et vérifier
    le projet. Il faut pouvoir expliquer le code et les tests, pas seulement les montrer.

## 13. Exemples de démonstration

### Suivre une création de tâche

Ouvrir `views/source/tache.html` et montrer le formulaire et le `<template>`.
Dans `views/scripts/tache.js`, suivre le gestionnaire `submit`, `createTaskRecord()` puis
`upsertTask()`. Montrer le passage par `writeTasks()`, `writeData()`, le preload et
`storage.write()`. Terminer par `renderTasks()` et la notification reçue par l’agenda.

Créer une tâche avec deux cases, en cocher une et expliquer le calcul de 50 %.
Changer son statut en En cours pour montrer qu’il reste distinct de la checklist.
Archiver, rétablir, puis valider et archiver pour comparer les deux comportements.

### Suivre un changement de thème

Ouvrir `personnalisation.js`, montrer le bouton écouté, `applyTheme()` et la sauvegarde.
Dans `nav.css`, trouver `:root[data-theme="sombre"]` et une variable de couleur.
Montrer ensuite que le même attribut est appliqué aux documents des iframes.

### Expliquer une erreur

Dans le formulaire d’une tâche, renseigner un début sans fin. Montrer le message,
`validateTaskDates()` puis `setCustomValidity()`. Pour les erreurs de fichier, montrer
le test de JSON invalide dans `regression.test.cjs`, sans modifier les données réelles.

### Expliquer un texte contenant des balises

Saisir un titre comme `<b>Réviser</b>`. Le texte doit apparaître littéralement : montrer
`textContent` dans les cartes et `escapeHtml()` dans le calendrier. Ne pas utiliser
un exemple qui exécute du code pendant la présentation.

## 14. Réviser et vérifier localement

```sh
npm test
npm run test:syntax
npm run test:ui
npm start
```

`npm test` lance les tests Node. `test:syntax` vérifie les scripts sans ouvrir l’application.
`test:ui` crée sa copie et ses données fictives dans un dossier temporaire, ouvre Electron,
exécute les parcours et enregistre des captures. Il ferme puis relance Electron pour vérifier
la persistance. Il peut nécessiter l’autorisation d’ouvrir une application graphique.
Les messages `ERR_BLOCKED_BY_CLIENT` du lecteur sont attendus : Spotify est bloqué par le test.

`npm start` ouvre l’application réelle de développement et peut écrire dans `model/`.
Si le terminal impose `ELECTRON_RUN_AS_NODE=1`, utiliser
`env -u ELECTRON_RUN_AS_NODE npm start`. Le test d’interface retire déjà cette variable.

Pour chaque fonction présentée, savoir dire : ses entrées, son résultat, les données
qu’elle modifie et ce qui se passe en cas d’erreur. Préparer les exemples avec des
informations fictives et garder les vrais fichiers utilisateur hors des manipulations.

## 15. Exporter les données en ZIP

### Présentation simple

> « En bas à droite, à gauche du bouton d’édition, le bouton Exporter les données crée une archive ZIP
> dans le dossier Téléchargements. Elle contient les tâches, les notes, les préférences
> et les données de l’application. Les fichiers d’origine restent inchangés.
> Je n’ai ajouté aucune dépendance : j’utilise les outils déjà fournis par Node et Electron. »

### Le trajet du clic

1. Dans `views/home.html`, le bouton `exporterDonnees` se trouve dans le footer,
   juste à gauche de `toggleEditMode`, avec l’icône `fa-solid fa-upload`.
   Il reprend les dimensions et effets des boutons du footer ainsi que les couleurs
   du bouton d’édition selon le thème. Le message `exportStatut` apparaît au-dessus
   des boutons et est annoncé aux lecteurs d’écran. Le résultat disparaît après
   10 secondes grâce à `setTimeout`. Un nouveau clic annule le précédent délai
   avec `clearTimeout` pour ne pas effacer le nouveau message trop tôt.
   La croix `fa-xmark` permet de fermer le message immédiatement : elle appelle
   `hideExportMessage()`, qui masque le bloc, vide le texte et annule le délai.
2. Dans `dashboard.js`, l’événement `click` désactive le bouton puis appelle
   `exportData()`, défini dans `controller/app-data.js`. Le bouton est réactivé
   dans `finally`, en cas de succès comme d’échec.
3. Le preload transmet uniquement la demande `data:export`. L’interface ne choisit
   aucun chemin et n’accède jamais directement aux fichiers.
4. Dans `main.js`, le gestionnaire vérifie que la demande vient de la page principale
   locale. Les chemins réels permettent de reconnaître aussi les alias de dossiers
   de macOS. La date locale fournit le nom `export_AAAA-MM-JJ.zip`.
5. `storage.readExportFiles()` attend les sauvegardes déjà engagées avec
   `Promise.all`, puis lit la liste autorisée dans une boucle. Les fichiers exportés
   sont `tasks.json`, `notes.json`, `preferences.json` et `app-data.json`.
   Il n’y a aucun parcours récursif du dossier. Un fichier manquant ou un lien
   symbolique fait échouer l’export.
6. `createZipArchive()` assemble l’archive ; `saveZipArchive()` l’écrit dans le
   dossier système obtenu par `app.getPath("downloads")`. Le message de succès
   apparaît après l’écriture effective. En cas d’erreur, un message explique les
   accès et l’espace disque à vérifier, sans exposer les chemins techniques.

### Pourquoi lire des octets plutôt que convertir le JSON ?

Un `Buffer` représente une suite d’octets. Lire sans préciser `utf8` renvoie
ce buffer. On ne fait ni `JSON.parse` ni `JSON.stringify` pendant l’export :
les accents, espaces et retours à la ligne restent exactement identiques.
Le service d’export ne crée pas les JSON absents et ne les modifie pas.

### Comment est construit le ZIP ?

ZIP est un format de rangement de fichiers qui autorise l’absence de compression.
Pour chaque fichier, une boucle ajoute un en-tête, son nom puis ses octets.
Un en-tête est un petit bloc qui décrit notamment la taille et le contrôle
d’intégrité du fichier. `crc32()`, fourni par `node:zlib`, calcule ce contrôle.
`writeUInt16LE()` et `writeUInt32LE()` écrivent des nombres sur deux ou quatre
octets, dans l’ordre imposé par ZIP.

À la fin, on ajoute le répertoire de l’archive : la liste des fichiers et leurs
positions. Le dernier bloc indique où trouver cette liste. `Buffer.concat()`
réunit les blocs en une seule archive. Les nombres hexadécimaux sont les signatures
standard du format ZIP. La date interne minimale est le 1er janvier 1980 ;
la date réelle d’export figure dans le nom de l’archive.

L’archive est préparée en mémoire. Ce ZIP classique est destiné aux petits fichiers
JSON de l’application ; les positions et tailles utilisent 32 bits.

### Pourquoi une boucle dans la sauvegarde ?

`saveZipArchive()` essaie d’ouvrir `export_AAAA-MM-JJ.zip` avec l’option `wx`.
Cette option crée un nouveau fichier et refuse de remplacer un fichier existant.
Si le nom est déjà pris, une boucle essaie `_2`, puis `_3`, etc.
En cas d’échec d’écriture, seul le ZIP incomplet de cet export est retiré.
Les permissions de création `0o600` limitent la lecture et l’écriture au propriétaire
sur les systèmes qui appliquent les permissions Unix.

### Démonstration devant les enseignants

Cliquer sur l’icône d’export à gauche du bouton d’édition, puis ouvrir
le dossier Téléchargements. Ouvrir le ZIP et montrer ses quatre fichiers.
Cliquer une deuxième fois : une nouvelle archive avec un suffixe apparaît,
sans écraser la première. Montrer ensuite le trajet du clic et expliquer
que les JSON sont seulement lus pendant l’export.

Les tests utilisent des données fictives dans un dossier temporaire : fichiers
autorisés, sauvegarde en cours, accents et retours à la ligne, conservation des
originaux, doublons, fichier absent, lien symbolique et refus d’export depuis
un panneau iframe. Les erreurs de disque sont aussi couvertes par un dossier
de destination absent. L’ouverture et l’extraction sont vérifiées séparément
avec un lecteur ZIP indépendant.
