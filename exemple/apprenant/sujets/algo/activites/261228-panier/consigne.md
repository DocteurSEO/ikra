---
titre: Le panier qui compte mal
forme: bug à réparer
comp: algo.types
geste: reparer
ecran: pratiquer
fichier: ./panier.js
tests: ./tests.js
pari: true
---
La boutique vend un pain à 5 € et une brioche à 3 €. La caisse affiche un total absurde.

1. Lis le code et **prédis** ce qu'il affiche.
2. Lance-le. Ton pari était juste ?
3. Répare `total`, puis clique sur **Vérifier**.

**Réussi quand** : les tests passent et tu sais dire d'où venait l'erreur.

## Indice 1
Que contient exactement `prix` dans la première ligne du panier ? Un nombre ?
## Indice 2
En JavaScript, `+` additionne des nombres mais colle des textes.
## Indice 3
La zone en cause est la ligne qui calcule `somme`.
