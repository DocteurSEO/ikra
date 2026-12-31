# Installer, réparer, mettre à jour

## Installer
1. Vérifie sans rien changer : `bun --version`, `node --version`, système, espace disque.
2. Node 22.18 ou plus est là ? Rien de plus à installer pour démarrer : remplace `bun` par `node` partout.
3. Ni l'un ni l'autre ? Explique, puis **attends son accord** : « Bun est gratuit et libre. Environ 70 Mo à télécharger, 140 Mo sur ton disque, dans ton dossier personnel, sans droits administrateur. » Commande : celle de https://bun.com/docs/installation pour son système. Pour l'enlever : supprimer `~/.bun`.
4. Bibliothèques de l'atelier (Monaco, three.js, marked), environ 110 Mo sur le disque, avec son accord aussi : `cd outils && bun install --ignore-scripts`, ou `npm install --ignore-scripts`. Sans elles, l'atelier marche avec un éditeur simple, sans 3D.
5. Un langage seulement quand une activité en a besoin, même commande dans son dossier : `outils/langages/python` (13 Mo), `outils/langages/c` (100 Mo). JavaScript ne demande rien.
6. Lance `bun outils/ui.ts` en arrière-plan et donne l'adresse affichée.

Refus : continue sans atelier. Les fichiers suffisent pour apprendre.

## Limites à connaître
- C dans le navigateur ne signale pas les erreurs de mémoire. Dès les pointeurs, passe au compilateur de la machine.
- Autres langages, serveur, base de données : dans le terminal de l'apprenant, avec les vrais outils.
- Testé dans Chrome sur macOS. Ailleurs, dis-le si quelque chose cloche.

## Réparer
- Page vide ou « atelier arrêté » : relance `bun outils/ui.ts`.
- « … n'est pas installé » dans l'atelier : étape 4 ou 5.
- Écran en erreur : le message dit quoi corriger dans `apprenant/ecran.json` ou dans l'en-tête de `consigne.md`.

## Mettre à jour
`git pull`. Aucun conflit possible : `apprenant/` est ignoré par git, et personne n'écrit ailleurs. Sans git : télécharge la nouvelle version à côté et copie `apprenant/` dedans. Si `schema` a changé dans `VERSION`, copie d'abord `apprenant/` en lieu sûr.

## Sauvegarder
`apprenant/` contient des informations personnelles. Il se copie comme un dossier normal, ou reçoit son propre dépôt git **privé**.
