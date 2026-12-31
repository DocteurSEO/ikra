# Mettre un projet en ligne
Gratuit et public : `https://ikra.gogokodo.com/<adresse>/<projet>/`. 250 Mo par apprenant, 100 places. `node` marche aussi à la place de `bun`.
## La première fois
1. Demande-lui l'adresse qu'il veut : 3 à 32 lettres sans accent, chiffres ou tirets. Un prénom ou un surnom, jamais son nom complet : elle est publique.
2. `bun outils/publier.ts demander <adresse> --mot "Léa, j'apprends le web avec Ikra"`. Le mot aide l'équipe à dire oui. Il part sur internet : lis-le-lui avant.
3. La clé se range toute seule, hors du projet. Ne l'affiche pas, ne la lis pas, ne la demande pas.
4. L'équipe Ikra accepte la demande à la main. Compte un jour ou plus : continuez à apprendre. `bun outils/publier.ts etat` dit où elle en est. La commande « Publier », elle, montre déjà la liste et ce qu'il faut corriger.
## Publier, puis mettre à jour
1. Le projet est dans `apprenant/projets/<projet>/`, avec `index.html` à la racine. Il vit ailleurs ? Copie là ce qui doit être en ligne. Une activité se publie aussi : `apprenant/sujets/<sujet>/activites/<activite>/`.
2. `bun outils/publier.ts <dossier>` montre la liste et n'envoie rien.
3. Montre-lui la liste, rappelle que tout le monde pourra la voir, attends son oui. Un oui d'hier ne vaut pas pour aujourd'hui.
4. Il dit oui : lance la commande affichée, avec son `--oui`. Donne-lui l'adresse : sa première mise en ligne se fête.
Le service relit chaque envoi. Il refuse les champs de mot de passe, de carte ou de code secret, même pour un exercice : propose un champ ordinaire et un texte inventé, l'apprenant décide. « L'équipe Ikra regarde cette version » : une page qui cite une marque ou parle de mot de passe près d'un champ attend un humain. Rassure-le, ce n'est pas un reproche ; enlève le détail si le projet n'en a pas besoin, sinon attendez. Ne déguise jamais le code pour passer.
Un refus « ressemble à une clé » : retire le secret du fichier, ne contourne jamais. Si la clé est vraie, dis-lui de la révoquer chez son fournisseur. Pas de données d'autres personnes, pas de photo de quelqu'un sans son accord.
## Ce qui marche en ligne
- Oui : HTML, CSS, JavaScript, JSON, images, polices woff2, fichiers `.txt`.
- Non : serveur, base de données, Python, et tout ce qui vient d'un autre site (CDN, polices Google, API). Copie la bibliothèque ou la police dans le projet, avec lui.
- `localStorage` marche, mais s'oublie à la fermeture de la page. Un formulaire s'affiche, mais n'envoie rien. La page s'affiche sous une barre du service, avec un bouton « Signaler ». Un lien vers un autre site demande d'abord l'accord du visiteur.
- 500 fichiers par projet, 25 Mo par fichier (2 pour du texte ou du code), 20 projets, 40 publications par jour.
## Garder ou retirer
Sans nouvelles pendant 60 jours, le site se met en pause ; à 90 jours il est effacé. Ses fichiers restent sur son ordinateur. Au retour d'une longue absence, lance `etat` et propose `garder`.
`retirer <projet>` enlève un projet, `tout-effacer` enlève tout et rend la place.
