---
titre: La vitrine qu'on ne lit pas
forme: page web à réparer
comp: web.css
geste: reparer
ecran: web
fichier: ./style.css
tests: ./tests.js
---
Voici la page d'une boulangerie. Le nom se lit à peine, et sur un téléphone la page déborde.

1. Choisis « téléphone » dans l'aperçu et fais défiler la page de côté. Qu'est-ce qui dépasse ?
2. Répare `style.css`. La page change pendant que tu écris.
3. Clique sur **Vérifier**.

**Réussi quand** : les tests passent et tu sais dire pourquoi une largeur en pixels posait problème.

## Indice 1
Deux règles seulement sont en cause. L'une choisit une couleur, l'autre une largeur.
## Indice 2
Cherche la différence entre `width` et `max-width`.
## Indice 3
La largeur fautive est dans la règle `.carte`. La couleur est dans la règle `h1`.
