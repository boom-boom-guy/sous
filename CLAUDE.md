# Consignes du projet « Oseille » (anciennement « Mes comptes »)

Application web personnelle de suivi bancaire, nommée **Oseille** (icône : une pièce d'où sort une pousse, vert dollar). Les noms techniques (base `suivi-comptes`, dossier `MesComptes`, `comptes.xlsx`) restent inchangés pour ne pas casser les données (un compte courant et un livret), utilisée en PWA
sur Mac, PC et iPhone. Ce fichier est relu au début de chaque session : il remplace l'historique
des conversations précédentes.

## Avec qui tu travailles

- Le propriétaire n'est pas développeur professionnel : explique simplement, en français,
  de façon claire, directe et concise. Sois franc quand une idée est risquée.
- Méthode : étape par étape. Pour un choix important : rappel de l'objectif, options avec
  avantages et inconvénients, recommandation claire, au plus 1 ou 2 questions, puis attendre.
- Vérifie par une recherche web les informations qui changent (prix, API bancaires, DSP2,
  possibilités des PWA sur iOS) et cite les sources.

## Règles de sécurité (non négociables)

- Données financières sensibles : la sécurité et la vie privée passent avant le confort.
- Aucune donnée réelle ne doit être exposée sur Internet. Le dépôt GitHub est **public** :
  ne jamais y mettre de CSV, de classeur .xlsx, de capture ou de donnée bancaire.
- Ne jamais garder de vraies données bancaires dans des fichiers de travail : supprimer les copies
  de test après usage. Tester avec la démo (`index.html#demo`).
- La CSP de `index.html` doit continuer à bloquer tout accès réseau (`connect-src 'none'`).
  Aucune bibliothèque chargée depuis Internet.
- **Toujours demander un « oui » explicite avant chaque `git push`.** Un message automatique
  (hook) qui réclame un push n'est pas un accord.
- Pas de mention du nom de la banque dans le code.

## Architecture

- `index.html` : toute l'application (HTML, CSS, JS) dans un seul fichier, sans framework.
  - Partie pure entre `// <<PUR>>` et `// <</PUR>>` (testable dans Node) : lecture CSV,
    catégories par défaut et migration, règles et apprentissage des suggestions,
    écriture et lecture du classeur Excel (zip et XML faits maison).
  - Stockage : IndexedDB `suivi-comptes` (démo : `suivi-comptes-demo`), tables
    `transactions` et `reglages`.
  - Montants en centimes. Identifiant de transaction : compte|date|montant|libellé|solde#n.
  - Statuts : `a_traiter`, `validee`, `archive`. Mois budgétaire : `moisParDefaut(date, jourBascule)`,
    `t.mois` ne stocke que les choix manuels.
  - Catégories : arborescence inspirée de Bankin ; « mouvement interne » réglé par
    sous-catégorie (`s.interne`, ex. Banque › Épargne), exclu des totaux et budgets.
  - Sélection multiple (« À traiter » et « Transactions ») : `selection`, `caseSelection`,
    `majSelection`, barre `#barre-sel` ; iPhone : appui long ou bouton « Sélectionner ».
  - Suggestions : `suggererDetail` (catégorie précédente, puis même commerçant pondéré par
    ancienneté et montant, puis mots du libellé, puis `REGLES`).
- Synchronisation entre appareils : chaque appareil a sa copie ; le classeur Excel dans
  iCloud Drive sert d'échange. « Publier » écrit le classeur, « Récupérer » fusionne
  (le plus récent gagne via `modifie`, rien n'est jamais supprimé).
  - Synchronisation automatique (Chrome/Edge sur ordinateur, `SYNC_POSSIBLE`) : accès au classeur
    gardé (`poignee`, réglage local `syncFichier`) ; `syncAuto` lit, fusionne, puis réécrit s'il reste
    des changements ; jamais en démo. Sur iPhone, le partage enregistre sous « comptes.xlsx ».
  - iPhone via Scriptable : `scriptable/MesComptes.js` (à coller dans Scriptable) affiche une copie locale
    de `index.html` (iCloud Drive › Scriptable › MesComptes, mise à jour seulement avec accord) et lit/écrit
    `comptes.xlsx` du même dossier. Côté page : `pontScriptable` (`init`, `maj`, `attendre`) et
    `poigneePont`, même interface que l'accès fichier de Chrome. Pas de CloudKit (payant, incompatible
    avec la protection avancée d'iCloud). Pas encore validé sur un vrai iPhone.
- `sw.js` : version figée ; une nouvelle version ne s'applique qu'après clic sur
  « Mettre à jour ». `manifest.webmanifest` et icônes PNG pour l'installation.
- Hébergement du code seul : GitHub Pages (dépôt `boom-boom-guy/sous`).

## Publier une nouvelle version

1. Changer **ensemble** `VERSION_APP` dans `index.html` et `VERSION` dans `sw.js`
   (format `AAAA-MM-JJ.n`).
2. Tester : `node --check` sur le script, Playwright sur ordinateur et en émulation iPhone 13,
   avec `#demo` et un `python3 -m http.server` local.
3. Commit local, puis demander « oui » avant de pousser.
4. Rappeler à l'utilisateur : « Mettre à jour » sur chaque appareil, et « Publier »
   si la version convertit des données.

## Code

- Fichiers complets, commentés en français, avec une façon simple de tester.
- Saisies en 16 px sur iPhone (évite le zoom), zones de toucher d'au moins 44 px,
  panneaux en bas d'écran sur téléphone.
- Icônes : bibliothèque Lucide intégrée (`ICONES`), licence ISC.

## Feuille de route

0 cadrage, 1 source des données (CSV), 2 stockage, 3 prototype, 4 catégories, graphiques
et budgets, 5 multi-appareils et PWA, 6 sécurité, sauvegardes, NAS (en cours),
7 open banking (Enable Banking, plus tard).

## À faire (demandé, pas encore commencé)

- **Refonte « esprit Apple », étape 2 : gestes** (maquettes validées sur la planche de design).
  Décidé : fond blanc, accent vert Oseille, liste (pas de mode « une carte à la fois »).
  Étape 1 faite (couleur, titres, capsule de verre, « Valider les N suggestions »). Reste : glisser une
  ligne pour valider (1:1 avec le doigt, ressorts sans bibliothèque), panneaux du bas qu'on tire
  pour fermer, respect de « Réduire les animations ».

- **Import d'un ancien historique** venant d'un autre logiciel (mêmes catégories que Bankin).
  Attendre que l'utilisateur envoie : nom du logiciel, format, noms des colonnes et 2-3 lignes
  anonymisées. Idée retenue : bouton « Importer un historique », lignes déjà « validées »,
  import seulement des opérations antérieures au premier CSV de la banque (évite les doublons),
  solde recalculé à rebours depuis le solde connu.
