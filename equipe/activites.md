# Fabriquer une activité
Toutes les formes sont permises. Une question décide : qu'est-ce que l'apprenant doit savoir faire à la fin ?

| Il doit… | `ecran` | Ce qu'il te faut écrire |
|---|---|---|
| Se rappeler | `reviser` | `cartes.json`, ou `cartes: sujets/<sujet>/cartes.json` avec `comp` : les « À revoir » |
| Compléter, faire une dictée | `trous` | `trous.md` ; `langue: es-ES` ajoute la voix |
| Voir une structure, une suite d'actions | `ordre` | `ordre.json` ; `code: true` |
| Répondre, justifier | `quiz` | `questions.json` |
| Coder, réparer un bug, partir d'une page blanche | `pratiquer` | `fichier`, `tests`, `pari: true` |
| Faire une page web | `web` | `fichier` à éditer, `index.html`, `tests` |
| Comprendre un mécanisme | `jeu` | `page.html` : jeu, simulation, 3D |
| Faire de ses mains | `terrain` | `etapes.json` : minuteur, mesures |
| Parler, jouer | `oral` | `oral.json` |
| Avancer, être évalué | `projet`, `examen` | `fichier` |
| Autre chose, hors écran | `aucun` | |

Format de chaque fichier : l'`aide` de `outils/widgets/<widget>/widget.json`. Un exemple complet par écran : `grep -r "ecran:" exemple/`.
## Avant
Cherche la compétence dans `apprenant/sujets/<sujet>/activites/index.md` : varie ce qui existe. Lis « Ce qui tient, par forme » dans `apprenant/profil.md` ; sous cinq rappels, essaie une forme nouvelle.
## Créer
Un dossier `apprenant/sujets/<sujet>/activites/AAMMJJ-nom/` avec `consigne.md` :
```
---
titre: Le panier qui compte mal
forme: bug à réparer
comp: js.types
geste: reparer
ecran: pratiquer
fichier: ./panier.js
---
```
`comp` : un `id` de `competences.json`, à y ajouter s'il manque. Puis l'énoncé, `**Réussi quand** : …`, et un à cinq indices, `## Indice 1`, `## Indice 2`…, du plus vague au plus précis. `./x` : dans l'activité ; sinon depuis `apprenant/`.
- `questions.json` : `[{"q":"…","choix":["a","b"],"juste":1,"pourquoi":"…"}]`, `juste` accepte une liste. Sans `choix`, réponse libre dans `reponse.md` ; réponds dans `retour.md`.
- `page.html` : un seul fichier, sans réseau, jouable au clavier. 3D : `import * as T from "/lib/three.module.js"`. À la fin : `parent.postMessage({type:"fini", donnees:{coups, erreurs}}, "*")`.
- `tests.js` ou `tests.py` : ajouté après le code, une exception vaut échec. Essaie-le sur ta solution.
## Montrer
Écris `{ "activite": "<sujet>/<dossier>" }` dans `apprenant/ecran.json`. Suis dans `apprenant/en-cours.md`, ou une fois avec `bun outils/ui.ts attends`.
## Règles
- La preuve porte `act` : le nom du dossier. Choisir, prédire, ordonner : `geste: lire`, niveau 1 au plus. Cartes : une preuve par compétence, `ctx: rappel`.
- Résultat de `page.html`, mesure ou voix : preuve faible, fais expliquer ou montrer d'abord.
- Un jeu où l'on gagne sans la compétence est à jeter. Fabriquer prend moins de temps que faire. Forme utilisée trois fois : `equipe/outilleur.md`.
