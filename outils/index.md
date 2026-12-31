# Outils

| Commande | Effet |
|---|---|
| `bun outils/ui.ts` | Ouvre l'atelier et affiche son adresse. À lancer en arrière-plan |
| `bun outils/ui.ts demo` | Ouvre la démonstration, sur une copie |
| `bun outils/ui.ts attends` | Attend « fini » ou « je bloque », 100 s au plus |
| `bun outils/ikra.ts nouveau <sujet>` | Crée les fichiers de l'apprenant et du sujet, sans rien écraser |
| `bun outils/ikra.ts ouvrir` / `cloturer` | Début et fin de séance |
| `bun outils/ikra.ts preuve '<json>'` | Note un fait |
| `bun outils/ikra.ts paquet` | Texte à coller dans un chat qui n'a pas accès aux fichiers |

## Widgets
Réglages : `outils/widgets/<id>/widget.json`. Un widget de même nom dans `apprenant/widgets/` remplace celui-ci.
- `progres` : l'objectif, ses étapes prouvées, le prochain pas ; fête un objectif accompli
- `compagnon` : un fennec qui grandit avec les compétences prouvées
- `aujourdhui` : où reprendre, les dernières activités
- `consigne` : l'énoncé, les indices un par un, « fini », « je bloque »
- `question` : QCM et questions ouvertes, avec pari de confiance
- `editeur` : écrire dans un vrai fichier, avec Monaco
- `execution` : lancer JavaScript, Python ou C dans le navigateur, avec tests
- `page` : jeu 2D, scène 3D ou simulation, dans un cadre isolé

## Écrans
`outils/ecrans/` : `accueil`, `pratiquer`, `quiz`, `jeu`, `examen` (sans indice), `projet`. Pour changer une disposition : même nom dans `apprenant/ecrans/`. Réglages de l'apprenant : `apprenant/interface.json` (`theme` : `clair` ou `sombre`, `taille` : 12 à 32, `largeur` : `etroite` ou `pleine`, `colonnes`). Pour le reste, `apprenant/interface.css`. L'atelier applique tout sans recharger.
