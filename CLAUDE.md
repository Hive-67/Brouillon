# Brouillon — règles

Ce dépôt contient **le store de Nolan** et **la maquette Feuille de Placement**.

## `store/` : NolanGame
Le store de jeux (PWA installable sur mobile et tablette 10 pouces).
Adresse : https://hive-67.github.io/Brouillon/store/

- **Intouchable.** On ne le supprime, ne le vide et ne le déplace jamais. Il reste où il est.
- On n'y touche que si Hive parle du store ou de NolanGame.
- Le détail est dans `store/CLAUDE.md`.
- GitHub Pages ne sert que `main` : le store vit donc dans `main`, dossier `store/`. La branche `store` est vide de contenu utile, on ne s'en sert pas.

## `feuille-placement/` : maquette Feuille de Placement
Refonte, en démo, d'une feuille de placement d'engins de dépôt (outil intranet fait par un collègue de Hive).
Adresse : https://hive-67.github.io/Brouillon/feuille-placement/

- Un seul fichier `index.html`, aucun appel Internet (pas de police, pas de bibliothèque en ligne) : il doit pouvoir être copié tel quel sur un intranet ou ouvert depuis un dossier.
- Données gardées dans le navigateur (localStorage). Partage entre PC : Fichier → Enregistrer / Ouvrir une copie (.json).
- **Aucune vraie donnée SNCF dans ce dépôt** : l'exemple est inventé (numéros, voies, interventions). Hive est salarié, on ne met aucun document interne en ligne.
- Séries d'engins réglables (nom, matériel, débuts de numéro, couleur) ; colonnes réglables ; tout est modifiable et annulable.
- Style et mouvements suivent le skill `apple-design` (dépôt Hive-67/HiveSkills) : ressorts sans rebond, lignes qui s'écartent en direct au glisser, barre translucide, en-têtes de créneau collants, réponse dès l'appui. Le garder si on retouche.

## Le reste
Vidé par Hive le 11/11/2026. Tout ce qui était là (bac d'essai, `coque-jeu/`, `jeu-cartes/`, `fenetres/`, `refonte/`, `plan-workflow-dev/`, `presentation-hive/`, `ruche/`) est gardé dans la branche `archive/avant-nettoyage-2026-11-11`.
La page « Le système Hive » (`ruche/`) vit maintenant dans DigiHive : dépôt `Hive-67/digihive-site`, branche `page-systeme-hive`.


## Les notes de séance

À la fin de chaque séance où du travail a été fait ou une décision prise, ajoute une note dans LaRuche, branche v5, fichier notes/AAAA-MM-JJ.md (date de Paris), au format décrit dans notes/README.md. Avant d'écrire, récupère la dernière version ; en cas de conflit au moment de pousser, récupère de nouveau et réessaie. Si tu ne peux pas écrire dans LaRuche, dis-le clairement à Hive à la fin de la séance.
