# Fabriquer une activité
Exercice, quiz, jeu en 2D ou en 3D, algorithme, enquête, oral, maquette en carton : toutes les formes sont permises. Une seule question décide : qu'est-ce que l'apprenant doit savoir faire à la fin ?

| Il doit… | Formes qui conviennent souvent |
|---|---|
| Se rappeler | cartes, quiz, jeu de vitesse |
| Comprendre un mécanisme | simulation, jeu où le mécanisme est la règle, dessin à compléter |
| Raisonner | algorithme, énigme, deux solutions à départager |
| Produire | tâche du projet, code à trous, page blanche |
| Diagnostiquer | bug implanté, enquête |
| Passer un examen | sujet réel, temps réel |

## Avant de créer
1. Cherche la compétence dans `apprenant/sujets/<sujet>/activites/index.md` : reprends ou varie ce qui existe.
2. Lis « Ce qui tient, par forme » dans `apprenant/profil.md`. En dessous de cinq rappels, essaie une forme nouvelle.
## Créer
Un dossier `apprenant/sujets/<sujet>/activites/AAMMJJ-nom/`. La forme est un champ, jamais un dossier.
- `consigne.md`, obligatoire : en-tête (`titre`, `forme`, `comp`, `geste`, réglages des widgets), énoncé, critère de réussite, `## Indice 1` à `## Indice 5`.
- `questions.json`, pour un quiz ou un QCM : `[{"q":"…","choix":["a","b"],"juste":1,"pourquoi":"…"}]`. `juste` accepte une liste. Sans `choix`, la réponse est un texte, écrit dans `reponse.md`.
- `page.html`, si l'activité a son propre écran (jeu, simulation). Un seul fichier, sans réseau, jouable au clavier. 2D : canvas. 3D : `import * as T from "/lib/three.module.js"`. À la fin, des faits et pas une note : `parent.postMessage({type:"fini", donnees:{coups, erreurs}}, "*")`.
- `tests.js` ou `tests.py`, si une machine peut juger : ajouté à la suite du code, une exception vaut échec. Essaie-le sur ta solution avant de proposer l'activité.
- `reponse.md` (l'apprenant) et `retour.md` (toi), si la réponse est un texte.
Le résultat n'est pas ici : c'est une preuve, avec `act` égal au nom du dossier.
## En-tête et affichage
```
---
titre: Le panier qui compte mal
forme: bug à réparer
comp: js.types
geste: reparer
ecran: pratiquer
fichier: ./panier.js
tests: ./tests.js
pari: true
---
```
`ecran`, obligatoire : `pratiquer` (code à lancer, avec `fichier`), `quiz` (avec `questions.json`), `jeu` (avec `page.html`), `examen`, `projet`, ou `aucun` hors écran. `fichier` : `./x` dans l'activité, sinon depuis `apprenant/`. Quatre exemples complets dans `exemple/apprenant/sujets/algo/activites/`.
Montre-la : écris `{ "activite": "<sujet>/<dossier>" }` dans `apprenant/ecran.json`. Suis-la : `apprenant/en-cours.md`, ou `bun outils/ui.ts attends`, qui rend la main sur « fini » ou « je bloque » (100 s au plus, une seule fois).
## Règles
- La forme est libre, la preuve ne l'est pas : choisir ou prédire se note `geste: lire` et ne dépasse pas le niveau 1.
- Le résultat envoyé par `page.html` est une preuve faible : fais expliquer avant de noter.
- Un jeu où l'on gagne sans la compétence est à jeter.
- Le temps de fabrication reste inférieur au temps de travail de l'apprenant. Utilisée trois fois : l'outilleur en fait un widget.
