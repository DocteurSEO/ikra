# Formats
`bun outils/ikra.ts nouveau <sujet>` crée tous ces fichiers, blocs auto compris, sauf la fiche du projet et les notions. Remplis-les, ne les recrée pas.
## apprenant/profil.md (30 lignes)
Qui ; But ; Pourquoi ce sujet ; Cadence réelle ; Intérêts ; Risque d'abandon ; `## Ce qui tient, par forme` avec un bloc auto ; `## Ce qui marche, ce qui bloque` (daté, preuves citées) ; `## Ses consignes, mot pour mot`.
## apprenant/projets/<projet>.md (20 lignes)
`<projet>` : un ou deux mots, `devis`, `carnet-de-courses`. Utilisateur nommé ; Scène finale ; Version du premier jour ; Hors périmètre. Le code vit à côté, dans `apprenant/projets/<projet>/`, avec son propre dépôt git.
## apprenant/index.md
```
---
maj: 2027-01-05
schema: 1
sujet_actif: javascript
---
# État
**But** : … **Projet** : … **Rythme** : …
**Lui parler** : trois consignes au plus.
## Reprendre ici
Étape, fichier ou activité, première action, pourquoi celle-ci.
## Lecture de l'IA
- [AAAA-MM-JJ] interprétation (preuves : 270105-2, 270105-3)
## Niveau
<!-- auto -->
<!-- /auto -->
```
## apprenant/objectifs.json et compagnon.json
Objectifs : écrits par le coach, format dans `equipe/coach.md`. `compagnon.json` (`nom`, `masque`) : écrit par l'atelier, à l'apprenant. `fetes.json` : écrit par l'atelier, n'y touche pas.
## apprenant/sujets/<sujet>/index.md
`# <Sujet>`, puis **Étape en cours** : n/N, livrable, échéance, lien vers `programme.md`. Ensuite `## Lecture de l'IA` et `## Compétences` avec un bloc auto.
## apprenant/sujets/<sujet>/competences.json
`[{"id":"js.async","nom":"Promesses et async/await","prerequis":["js.fonctions"],"etape":4}]`. Jamais de niveau ici.
## apprenant/sujets/<sujet>/programme.md
Livrable final, puis par étape : livrable, date visée, compétences, ressources, critère de réussite. Étape finie : une ligne avec la date réelle.
## apprenant/sujets/<sujet>/notions/<notion>.md (400 tokens)
Née d'une erreur réelle : l'erreur vécue, l'explication sur le projet, la question à se poser. Première ligne : `# Titre : résumé en dix mots`.
## apprenant/sujets/<sujet>/activites/index.md
`# Activités`, puis un bloc auto.
## apprenant/journal/AAAA-MM.md
`## 2027-01-05, 55 min` (durée si tu la connais), puis **Fait**, **Décidé et pourquoi**, **Ensuite**.
