# A Boring Game

Prototype de jeu de création de jeu. Le joueur expérimente des règles et observe les dynamiques émergentes.

## Développement

- Node.js 22 (22.12+)
- `npm install`
- `npm run dev` : aperçu local ou Codespaces
- `npm run check` : vérification des types et composants
- `npm run build` : compilation statique dans `dist/`

## Architecture

- `src/game/` : moteur et règles en TypeScript pur, indépendant de l'interface.
- `src/App.svelte` : interface Svelte.
- `src/main.ts` : point d'entrée.

GitHub Actions compile et publie sur GitHub Pages à chaque modification de `main`.

Version 0.0.1 : un bouton permet de gagner. Actualiser la page recommence la partie.

Version 0.0.2 : questionnaire de satisfaction après la victoire. Une note de 4 ou 5 permet de rejouer ; une note de 1 à 3 propose quatre axes d’amélioration (pas encore implémentés).

Version 0.0.3 : mode admin accessible via `?admin=1` (outil public de test sans authentification). Paramètres : stakes, issues par stake, joueurs et motivation maximale par joueur/issue. Les Bets sont modifiables ; un tirage impose au moins un zéro par stake si plusieurs issues. Pas de budget global imposé. Les votes sont libres, majorité absolue et scores en direct. Le méta-jeu est séparé du moteur.

Version 0.0.4 : nombre d’issues fixe ou aléatoire de 2 à X pour chaque stake. Budget de motivation par joueur : aléatoire de 0 à X par stake, total fixe X sur tous les stakes, ou fixe X par stake. Les points sont répartis aléatoirement entre les issues, avec au moins une issue à zéro si plusieurs issues. Les modifications manuelles sont signalées si elles sortent du budget généré.

Version 0.0.5 : contraintes de génération cumulables. X joueurs, Y stakes, Z issues au maximum, W motivation maximale par joueur et par stake. Les trois égalisations concernent respectivement les totaux par joueur, les totaux par stake et les totaux individuels sur un même stake. Les contraintes impossibles sont signalées ; les edits manuels hors contraintes restent signalés.

Version 0.0.6 : budget global fixe X × Y × W, sans plafond individuel par stake. Le deuxième minimum par joueur est Y (nombre de stakes), et les égalisations restent facultatives.

Version 0.0.7 : second budget global fixe Y × Z issues ; chaque stake possède au moins une issue, ou deux quand la règle l’impose. Z et W sont des moyennes ; la distribution par stake n’est pas plafonnée par ces valeurs. L’égalisation des issues dépend du minimum de deux issues.

Version 0.0.8 : représentation des Bets en points visuels, échelle commune adaptative et valeur numérique modifiable.

Version 0.0.9 : affichage graphique par défaut ; checkbox indépendante pour afficher et éditer les Bets numériques.

Version 0.0.10 : modes de score en temps réel, pondération Bet × votes ou majorité stricte des votes exprimés (option : tous les joueurs). Le mode initial conserve la majorité absolue historique.

Version 0.0.11 : préréglage admin 3 joueurs, 3 stakes, 3 issues et 5 motivations par joueur/stake. Toutes les contraintes sont cochées sauf l’issue positive unique ; le méta-jeu conserve son réglage initial.

Version 0.0.12 : présentation admin compacte, contraintes de motivation sur deux colonnes et barre de commandes condensée.

Version 0.0.13 : égalisation des totaux de motivation par issue (toutes les issues de la partie), imbriquée sous l’égalisation par stake. Allocation par flux entier ; les supports aléatoires sont essayés un nombre borné de fois lorsque certaines cases doivent rester nulles.

Version 0.0.14 : égalisation des totaux par issue uniquement au sein de chaque stake. Les nombres d’issues varient si autorisés et sont choisis parmi les diviseurs admissibles du budget par stake, avec Y × Z issues au total.

Version 0.0.15 : diagnostic préalable déterministe des incompatibilités prouvées, marquage des règles et blocage de la génération impossible. Le tableau précédent est distingué des paramètres non appliqués.
